import { randomBytes } from 'node:crypto';

import { TECH_STACKS } from './analysis.js';
import { sha256Hex } from './fingerprint.js';
import type { ImpactLevel, PulseItem, Subscription } from './types.js';

const IMPACT_WEIGHT: Record<ImpactLevel, number> = {
    INFO: 1,
    MEDIUM: 2,
    HIGH: 3,
};

export function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
    const normalized = normalizeEmail(email);
    return (
        normalized.length >= 3 &&
        normalized.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
    );
}

export function isTechStack(value: string): boolean {
    return TECH_STACKS.includes(value);
}

export function normalizeTechStacks(values: readonly string[]): string[] {
    const selected = new Set(
        values
            .map((value) => value.trim())
            .filter((value) => TECH_STACKS.includes(value)),
    );
    return TECH_STACKS.filter((stack) => selected.has(stack));
}

export function impactWeight(level: ImpactLevel): number {
    return IMPACT_WEIGHT[level];
}

export interface SubscriptionProfile {
    techStacks: readonly string[];
    minImpactLevel: ImpactLevel;
}

/**
 * 技术栈交集 + 最低影响等级过滤的纯函数画像匹配。
 * techStacks 为空表示不限制技术栈。
 */
export function matchesSubscriptionProfile(
    item: PulseItem,
    profile: SubscriptionProfile,
): boolean {
    if (impactWeight(item.impactLevel) < impactWeight(profile.minImpactLevel)) {
        return false;
    }
    if (profile.techStacks.length === 0) {
        return true;
    }
    return profile.techStacks.some((stack) => item.techStacks.includes(stack));
}

/** 只有邮箱所有权已确认且未停用的订阅才允许进入推送流程。 */
export function isDeliverableSubscription(subscription: Subscription): boolean {
    return subscription.active && subscription.verifiedAt !== null;
}

export function matchesSubscription(item: PulseItem, subscription: Subscription): boolean {
    return isDeliverableSubscription(subscription) && matchesSubscriptionProfile(item, subscription);
}

/** 32 字节随机令牌，base64url 编码，仅通过确认邮件送达邮箱所有者。 */
export function createVerificationToken(): string {
    return randomBytes(32).toString('base64url');
}

/** 明文令牌永不高持久化，只校验其 SHA-256 哈希。 */
export function hashVerificationToken(token: string): string {
    return sha256Hex(`huaweipulse:verify:${token}`);
}

/** 令牌格式校验：base64url 编码的 32 字节 = 43 个字符。 */
export function isValidVerificationToken(token: string): boolean {
    return /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function filterDeliverableItems(
    items: readonly PulseItem[],
    subscription: Subscription,
    deliveredItemIds: ReadonlySet<string>,
): PulseItem[] {
    return items.filter(
        (item) =>
            !deliveredItemIds.has(item.id) && matchesSubscription(item, subscription),
    );
}

/**
 * 同一订阅者 + 同一组动态生成稳定去重 Key；动态顺序不影响结果。
 */
export function buildDeliveryDedupKey(
    subscriptionId: string,
    itemIds: readonly string[],
): string {
    const normalizedIds = [...new Set(itemIds)].sort((left, right) =>
        left.localeCompare(right),
    );
    return sha256Hex(`huaweipulse:delivery:${subscriptionId}:${normalizedIds.join(',')}`);
}

export const TEST_DEDUP_PREFIX = 'huaweipulse:delivery:test:';

export function buildTestDedupKey(subscriptionId: string, seed: string): string {
    return `${TEST_DEDUP_PREFIX}${sha256Hex(
        `huaweipulse:delivery:test:${subscriptionId}:${seed}`,
    )}`;
}

export function isTestDeliveryDedupKey(dedupKey: string): boolean {
    return dedupKey.startsWith(TEST_DEDUP_PREFIX);
}