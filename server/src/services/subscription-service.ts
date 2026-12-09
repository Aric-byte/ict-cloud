import { TECH_STACKS } from '../domain/analysis.js';
import { renderVerificationEmail } from '../domain/email.js';
import { AppError } from '../domain/errors.js';
import {
    DIGEST_FREQUENCIES,
    IMPACT_LEVELS,
} from '../domain/types.js';
import type {
    DigestFrequency,
    ImpactLevel,
    Subscription,
} from '../domain/types.js';
import {
    createVerificationToken,
    hashVerificationToken,
    isTechStack,
    isValidEmail,
    isValidVerificationToken,
    normalizeEmail,
    normalizeTechStacks,
} from '../domain/subscription.js';
import type {
    MailPort,
    SubscriptionCreateInput,
    SubscriptionRepository,
    SubscriptionUpdateInput,
} from '../domain/ports.js';

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

function isUniqueViolation(error: unknown): boolean {
    return (
        typeof error === 'object' &&
        error !== null &&
        (error as { code?: unknown }).code === '23505'
    );
}

function normalizeTechStackInput(values: readonly string[]): string[] {
    const canonical: string[] = [];
    for (const raw of values) {
        const trimmed = raw.trim();
        if (trimmed.length === 0) {
            continue;
        }
        const matched = TECH_STACKS.find(
            (stack) => stack.toLowerCase() === trimmed.toLowerCase(),
        );
        if (matched === undefined || !isTechStack(matched)) {
            throw AppError.validation(`不支持的技术栈：${raw}`);
        }
        canonical.push(matched);
    }
    return normalizeTechStacks(canonical);
}

function assertImpactLevel(value: string): ImpactLevel {
    const upper = value.trim().toUpperCase();
    if (!IMPACT_LEVELS.includes(upper as ImpactLevel)) {
        throw AppError.validation(`minImpactLevel 仅支持 ${IMPACT_LEVELS.join(' / ')}`);
    }
    return upper as ImpactLevel;
}

function assertDigestFrequency(value: string): DigestFrequency {
    const upper = value.trim().toUpperCase();
    if (!DIGEST_FREQUENCIES.includes(upper as DigestFrequency)) {
        throw AppError.validation(
            `digestFrequency 仅支持 ${DIGEST_FREQUENCIES.join(' / ')}`,
        );
    }
    return upper as DigestFrequency;
}

function assertEmail(value: string): string {
    const email = normalizeEmail(value);
    if (!isValidEmail(email)) {
        throw AppError.validation('邮箱格式非法');
    }
    return email;
}

function assertSubscriberName(value: string, email: string): string {
    const trimmed = value.trim();
    if (trimmed.length > 80) {
        throw AppError.validation('subscriberName 长度不能超过 80 个字符');
    }
    return trimmed.length > 0 ? trimmed : email.split('@')[0] ?? '华为云开发者';
}

export interface SubscriptionServiceDeps {
    subscriptions: SubscriptionRepository;
    mailer: MailPort;
    publicBaseUrl: string;
    now?: () => Date;
}

export class SubscriptionService {
    private readonly now: () => Date;
    private readonly publicBaseUrl: string;

    constructor(private readonly deps: SubscriptionServiceDeps) {
        this.now = deps.now ?? (() => new Date());
        this.publicBaseUrl = deps.publicBaseUrl.replace(/\/$/, '');
    }

    async list(): Promise<{ subscriptions: Subscription[] }> {
        return { subscriptions: await this.deps.subscriptions.listSubscriptions() };
    }

    private buildVerificationUrl(token: string): string {
        return `${this.publicBaseUrl}/api/v1/subscriptions/verify?token=${encodeURIComponent(token)}`;
    }

    /** 生成新令牌、落库哈希、发送确认邮件；返回带演示链接的订阅对象。 */
    private async issueVerification(subscription: Subscription): Promise<Subscription> {
        const token = createVerificationToken();
        const expiresAt = new Date(this.now().getTime() + VERIFICATION_TTL_MS);
        const updated = await this.deps.subscriptions.updateSubscription(subscription.id, {
            verificationTokenHash: hashVerificationToken(token),
            verificationExpiresAt: expiresAt.toISOString(),
            verifiedAt: null,
            active: true,
        });
        if (!updated) {
            throw AppError.notFound(`订阅不存在：${subscription.id}`);
        }

        const verificationUrl = this.buildVerificationUrl(token);
        const rendered = renderVerificationEmail({
            subscriberName: updated.subscriberName,
            email: updated.email,
            verificationUrl,
            deliveryMode: this.deps.mailer.mode,
            expiresAt,
        });
        const result = await this.deps.mailer.send({
            to: updated.email,
            subject: rendered.subject,
            html: rendered.html,
            text: rendered.text,
        });
        if (result.status === 'FAILED') {
            throw new AppError(
                'INTERNAL_ERROR',
                '确认邮件发送失败，请稍后重试',
                503,
                result.errorMessage ? { reason: result.errorMessage } : undefined,
            );
        }

        return {
            ...updated,
            verificationUrl: this.deps.mailer.mode === 'DRY_RUN' ? verificationUrl : null,
        };
    }

    async create(input: SubscriptionCreateInput): Promise<Subscription> {
        const email = assertEmail(input.email);
        const normalized: SubscriptionCreateInput = {
            subscriberName: assertSubscriberName(input.subscriberName, email),
            email,
            techStacks: normalizeTechStackInput(input.techStacks),
            minImpactLevel: assertImpactLevel(input.minImpactLevel),
            digestFrequency: assertDigestFrequency(input.digestFrequency),
            active: input.active,
        };

        const existing = await this.deps.subscriptions.findSubscriptionByEmail(email);
        if (existing) {
            if (existing.verifiedAt !== null) {
                throw AppError.conflict('该邮箱已验证并订阅');
            }
            // 未验证时重复提交视为重新发送确认邮件，避免用户卡在待验证状态。
            return this.issueVerification(existing);
        }

        let created: Subscription;
        try {
            created = await this.deps.subscriptions.createSubscription({
                ...normalized,
                verifiedAt: null,
                verificationExpiresAt: null,
                verificationTokenHash: null,
            });
        } catch (error) {
            if (isUniqueViolation(error)) {
                throw AppError.conflict('该邮箱已存在订阅');
            }
            throw error;
        }

        return this.issueVerification(created);
    }

    /** 校验邮件中的令牌； token 只匹配数据库里的哈希，且必须在有效期内。 */
    async verify(token: string): Promise<Subscription> {
        const candidate = token.trim();
        if (!isValidVerificationToken(candidate)) {
            throw AppError.validation('确认链接无效');
        }
        const subscription = await this.deps.subscriptions.findSubscriptionByTokenHash(
            hashVerificationToken(candidate),
        );
        if (!subscription) {
            throw AppError.validation('确认链接无效或已被使用');
        }

        const expiresAt = subscription.verificationExpiresAt;
        if (expiresAt !== null && new Date(expiresAt).getTime() < this.now().getTime()) {
            throw AppError.validation('确认链接已过期，请重新提交订阅');
        }

        const verified = await this.deps.subscriptions.updateSubscription(subscription.id, {
            verifiedAt: this.now().toISOString(),
            verificationExpiresAt: null,
            verificationTokenHash: null,
            active: true,
        });
        if (!verified) {
            throw AppError.notFound(`订阅不存在：${subscription.id}`);
        }
        return verified;
    }

    async resend(subscriptionId: string): Promise<Subscription> {
        const subscription = await this.deps.subscriptions.getSubscriptionById(subscriptionId);
        if (!subscription) {
            throw AppError.notFound(`订阅不存在：${subscriptionId}`);
        }
        if (subscription.verifiedAt !== null) {
            throw AppError.validation('该订阅已完成邮箱验证');
        }
        return this.issueVerification(subscription);
    }

    async update(
        subscriptionId: string,
        patch: SubscriptionUpdateInput,
    ): Promise<Subscription> {
        const current = await this.deps.subscriptions.getSubscriptionById(subscriptionId);
        if (!current) {
            throw AppError.notFound(`订阅不存在：${subscriptionId}`);
        }
        const normalized: SubscriptionUpdateInput = {};
        if (patch.subscriberName !== undefined) {
            normalized.subscriberName = patch.subscriberName.trim();
            if (normalized.subscriberName.length > 80) {
                throw AppError.validation('subscriberName 长度不能超过 80 个字符');
            }
        }
        if (patch.email !== undefined) {
            normalized.email = assertEmail(patch.email);
            const existing = await this.deps.subscriptions.findSubscriptionByEmail(
                normalized.email,
            );
            if (existing && existing.id !== subscriptionId) {
                throw AppError.conflict('该邮箱已存在订阅');
            }
        }
        if (patch.techStacks !== undefined) {
            normalized.techStacks = normalizeTechStackInput(patch.techStacks);
        }
        if (patch.minImpactLevel !== undefined) {
            normalized.minImpactLevel = assertImpactLevel(patch.minImpactLevel);
        }
        if (patch.digestFrequency !== undefined) {
            normalized.digestFrequency = assertDigestFrequency(patch.digestFrequency);
        }
        if (patch.active !== undefined) {
            normalized.active = patch.active;
        }

        let updated: Subscription | null;
        try {
            updated = await this.deps.subscriptions.updateSubscription(
                subscriptionId,
                normalized,
            );
        } catch (error) {
            if (isUniqueViolation(error)) {
                throw AppError.conflict('该邮箱已存在订阅');
            }
            throw error;
        }

        if (!updated) {
            throw AppError.notFound(`订阅不存在：${subscriptionId}`);
        }

        // 换绑邮箱必须重新验证，否则可把已验证状态带到他人邮箱。
        if (normalized.email !== undefined && normalized.email !== current.email) {
            return this.issueVerification(updated);
        }
        return updated;
    }
}
