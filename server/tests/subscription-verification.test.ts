import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { renderVerificationEmail } from '../src/domain/email.js';
import { DryRunMailer } from '../src/infra/mailer.js';
import { MemoryRepository } from '../src/infra/memory-repository.js';
import { SubscriptionService } from '../src/services/subscription-service.js';
import { buildTestHarness } from './helpers.js';

type Harness = ReturnType<typeof buildTestHarness>;

async function submit(harness: Harness, email: string, frequency: 'IMMEDIATE' | 'DAILY' = 'DAILY') {
    const response = await request(harness.app)
        .post('/api/v1/subscriptions')
        .send({
            subscriberName: '订阅者',
            email,
            techStacks: ['RDS'],
            minImpactLevel: 'INFO',
            digestFrequency: frequency,
            active: true,
        });
    expect(response.status).toBe(200);
    return {
        body: response.body.data as { id: string; verifiedAt: string | null; verificationUrl: string },
        token: new URL(response.body.data.verificationUrl).searchParams.get('token') ?? '',
    };
}

async function confirm(harness: Harness, token: string) {
    return request(harness.app).get(`/api/v1/subscriptions/verify?token=${token}`);
}

describe('订阅邮箱所有权验证', () => {
    it('提交后处于待验证状态，且 DRY_RUN 下给出可点击的确认链接', async () => {
        const harness = buildTestHarness();
        const { body, token } = await submit(harness, 'owner@example.com');
        expect(body.verifiedAt).toBeNull();
        expect(token.length).toBe(43);
        expect(body.verificationUrl).toContain('/api/v1/subscriptions/verify?token=');
    });

    it('未验证的订阅不进入任何推送流程', async () => {
        const harness = buildTestHarness();
        await harness.repository.insertItem({
            sourceId: '1',
            externalId: null,
            title: 'RDS 安全公告',
            url: 'https://www.huaweicloud.com/notice/verify-test',
            publishedAt: null,
            rawExcerpt: '公告',
            contentText: '公告',
            contentSha256: 'sha-verify-test',
            impactLevel: 'HIGH',
            techStacks: ['RDS'],
            aiSummary: '摘要',
            actionAdvice: [],
            generationMode: 'LOCAL_RULE',
        });
        await submit(harness, 'stranger@example.com');

        const dispatch = await harness.deliveryService.dispatch();
        expect(dispatch.subscriptionsProcessed).toBe(0);
        expect(dispatch.delivered).toBe(0);
        expect((await harness.deliveryService.list({ page: 1, pageSize: 20 })).total).toBe(0);
    });

    it('错误令牌无法确认订阅', async () => {
        const harness = buildTestHarness();
        const { body } = await submit(harness, 'wrong-token@example.com');
        const response = await confirm(harness, 'a'.repeat(43));
        expect(response.status).toBe(400);
        expect(response.text).toContain('确认失败');
        const stored = await harness.repository.getSubscriptionById(body.id);
        expect(stored?.verifiedAt).toBeNull();
    });

    it('本人点击邮件链接后订阅才生效，令牌一次性使用', async () => {
        const harness = buildTestHarness();
        const { body, token } = await submit(harness, 'verified@example.com');
        const response = await confirm(harness, token);

        expect(response.status).toBe(200);
        expect(response.text).toContain('订阅已确认');
        const stored = await harness.repository.getSubscriptionById(body.id);
        expect(stored?.verifiedAt).not.toBeNull();
        expect(stored?.verificationTokenHash).toBeNull();

        const reused = await confirm(harness, token);
        expect(reused.status).toBe(400);
        expect(reused.text).toContain('无效或已被使用');
    });

    it('换绑邮箱会重新进入待验证状态，旧令牌失效', async () => {
        const harness = buildTestHarness();
        const { body, token } = await submit(harness, 'first@example.com');
        await confirm(harness, token);

        const changed = await request(harness.app)
            .patch(`/api/v1/subscriptions/${body.id}`)
            .send({ email: 'second@example.com' });
        expect(changed.status).toBe(200);
        expect(changed.body.data.email).toBe('second@example.com');
        expect(changed.body.data.verifiedAt).toBeNull();

        const oldToken = await confirm(harness, token);
        expect(oldToken.status).toBe(400);
    });

    it('超过有效期的确认链接不可使用', async () => {
        const repository = new MemoryRepository();
        let clock = new Date('2026-01-01T00:00:00.000Z');
        const service = new SubscriptionService({
            subscriptions: repository,
            mailer: new DryRunMailer(),
            publicBaseUrl: 'http://localhost:3000',
            now: () => clock,
        });
        const created = await service.create({
            subscriberName: '过期订阅者',
            email: 'expired@example.com',
            techStacks: [],
            minImpactLevel: 'INFO',
            digestFrequency: 'DAILY',
            active: true,
        });
        const token = new URL(created.verificationUrl ?? '').searchParams.get('token') ?? '';

        clock = new Date('2026-01-02T01:00:00.000Z');
        await expect(service.verify(token)).rejects.toThrow('确认链接已过期');
    });

    it('确认邮件本身不含明文令牌以外的凭据，且链接通过协议白名单', () => {
        const rendered = renderVerificationEmail({
            subscriberName: '订阅者',
            email: 'owner@example.com',
            verificationUrl: 'javascript:alert(1)',
            deliveryMode: 'DRY_RUN',
            expiresAt: new Date('2026-01-02T00:00:00.000Z'),
        });
        expect(rendered.html).toContain('确认链接无效');
        expect(rendered.html).not.toContain('javascript:alert');
    });
});

describe('推送频率分流', () => {
    it('DAILY 与 IMMEDIATE 订阅只由各自窗口处理', async () => {
        const harness = buildTestHarness();
        await harness.repository.insertItem({
            sourceId: '1',
            externalId: null,
            title: 'ECS 新规格',
            url: 'https://www.huaweicloud.com/notice/frequency-test',
            publishedAt: null,
            rawExcerpt: '公告',
            contentText: '公告',
            contentSha256: 'sha-frequency-test',
            impactLevel: 'HIGH',
            techStacks: ['RDS'],
            aiSummary: '摘要',
            actionAdvice: [],
            generationMode: 'LOCAL_RULE',
        });

        const immediate = await submit(harness, 'immediate@example.com', 'IMMEDIATE');
        const daily = await submit(harness, 'daily@example.com', 'DAILY');
        await confirm(harness, immediate.token);
        await confirm(harness, daily.token);

        const instantWindow = await harness.deliveryService.dispatch(['IMMEDIATE']);
        expect(instantWindow.subscriptionsProcessed).toBe(1);
        expect(instantWindow.results[0]?.subscriptionId).toBe(immediate.body.id);

        const dailyWindow = await harness.deliveryService.dispatch(['DAILY']);
        expect(dailyWindow.subscriptionsProcessed).toBe(1);
        expect(dailyWindow.results[0]?.subscriptionId).toBe(daily.body.id);

        const all = await harness.deliveryService.dispatch();
        expect(all.subscriptionsProcessed).toBe(2);
        expect(all.delivered).toBe(0);
    });
});
