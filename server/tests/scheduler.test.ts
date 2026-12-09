import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createCronScheduler } from '../src/infra/cron-scheduler.js';
import { buildTestHarness } from './helpers.js';

describe('定时调度状态与手动触发', () => {
    it('CRON_ENABLED=false 时状态为禁用/未激活，但可手动触发一次 onTick', async () => {
        let called = 0;
        const scheduler = createCronScheduler({
            enabled: false,
            expression: '0 */6 * * *',
            onTick: async () => {
                called += 1;
            },
        });

        scheduler.start();
        expect(scheduler.isActive()).toBe(false);
        expect(scheduler.status()).toEqual({
            enabled: false,
            expression: '0 */6 * * *',
            active: false,
            busy: false,
            lastRunAt: null,
            lastOutcome: null,
            runCount: 0,
        });

        const result = await scheduler.trigger();
        expect(result.triggered).toBe(true);
        expect(result.outcome).toBe('SUCCESS');
        expect(called).toBe(1);
        expect(scheduler.status().runCount).toBe(1);
        expect(scheduler.status().lastOutcome).toBe('SUCCESS');
        expect(scheduler.status().lastRunAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('onTick 抛错时结果为 FAILED 且日志脱敏，不中断服务', async () => {
        const logger = vi.fn();
        const scheduler = createCronScheduler({
            enabled: false,
            expression: '0 */6 * * *',
            logger,
            onTick: async () => {
                throw new Error('MAIL_PASS=<super-secret-value> 连接失败');
            },
        });

        const result = await scheduler.trigger();
        expect(result.outcome).toBe('FAILED');
        expect(result.message).not.toContain('super-secret-value');
        expect(scheduler.status().lastOutcome).toBe('FAILED');
        expect(JSON.stringify(logger.mock.calls)).not.toContain('super-secret-value');
    });

    it('上一轮未结束时再次触发返回 SKIPPED 并互斥', async () => {
        let release = (): void => { return; };
        const gate = new Promise<void>((resolve) => {
            release = resolve;
        });
        const scheduler = createCronScheduler({
            enabled: false,
            expression: '0 */6 * * *',
            onTick: async () => {
                await gate;
            },
        });

        const first = scheduler.trigger();
        const second = await scheduler.trigger();
        expect(second.triggered).toBe(false);
        expect(second.outcome).toBe('SKIPPED');
        expect(scheduler.status().busy).toBe(true);

        release();
        await first;
        expect(scheduler.status().busy).toBe(false);
        expect(scheduler.status().runCount).toBe(1);
    });
});

describe('调度器 HTTP 接口', () => {
    const harness = buildTestHarness();

    it('GET /api/v1/scheduler 返回统一响应与禁用状态', async () => {
        const response = await request(harness.app).get('/api/v1/scheduler');

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.data.enabled).toBe(false);
        expect(response.body.data.active).toBe(false);
        expect(response.body.data.runCount).toBe(0);
    });

    it('POST /api/v1/scheduler/run 手动执行采集→推送并返回 SUCCESS', async () => {
        const response = await request(harness.app).post('/api/v1/scheduler/run');

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.data.triggered).toBe(true);
        expect(response.body.data.outcome).toBe('SUCCESS');

        const status = await request(harness.app).get('/api/v1/scheduler');
        expect(status.body.data.runCount).toBe(1);
        expect(status.body.data.lastOutcome).toBe('SUCCESS');
    });
});
