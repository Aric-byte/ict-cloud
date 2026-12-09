import cron from 'node-cron';

import { redactSecrets } from '../domain/redact.js';
import type { SchedulerRunResult, SchedulerStatus } from '../domain/types.js';

export interface CronSchedulerOptions {
    enabled: boolean;
    expression: string;
    onTick: () => Promise<void>;
    logger?: (message: string) => void;
}

export interface CronScheduler {
    start(): void;
    stop(): void;
    isActive(): boolean;
    status(): SchedulerStatus;
    trigger(): Promise<SchedulerRunResult>;
}

/**
 * 公共调度状态与触发逻辑。
 * - 自动 tick 与手动 trigger 共用同一入口，确保 busy 互斥与统计口径一致；
 * - 即使 CRON_ENABLED=false（Noop 实现），手动 trigger 仍会执行一次 onTick，
 *   这正是运行时接口要补的能力：配置关闭时也能从 API 手动跑一轮采集→推送。
 */
abstract class BaseCronScheduler implements CronScheduler {
    protected runCount = 0;
    protected lastRunAt: string | null = null;
    protected lastOutcome: SchedulerRunResult['outcome'] = 'SKIPPED';
    protected busy = false;

    constructor(protected readonly options: CronSchedulerOptions) { }

    abstract start(): void;
    abstract stop(): void;
    abstract isActive(): boolean;

    status(): SchedulerStatus {
        return {
            enabled: this.options.enabled,
            expression: this.options.expression,
            active: this.isActive(),
            busy: this.busy,
            lastRunAt: this.lastRunAt,
            lastOutcome: this.runCount === 0 ? null : this.lastOutcome,
            runCount: this.runCount,
        };
    }

    async trigger(): Promise<SchedulerRunResult> {
        if (this.busy) {
            this.lastOutcome = 'SKIPPED';
            this.log('[cron] 上一轮任务尚未结束，跳过本次触发。');
            return {
                triggered: false,
                outcome: 'SKIPPED',
                message: '上一轮任务尚未结束，跳过本次触发',
            };
        }

        this.busy = true;
        try {
            await this.options.onTick();
            const stamp = new Date().toISOString();
            this.lastRunAt = stamp;
            this.lastOutcome = 'SUCCESS';
            this.runCount += 1;
            return { triggered: true, outcome: 'SUCCESS', message: '采集与推送已完成' };
        } catch (error) {
            const raw = error instanceof Error ? error.message : '未知定时任务错误';
            const message = redactSecrets(raw);
            this.lastRunAt = new Date().toISOString();
            this.lastOutcome = 'FAILED';
            this.runCount += 1;
            this.log(`[cron] 任务执行失败：${message}`);
            return { triggered: true, outcome: 'FAILED', message };
        } finally {
            this.busy = false;
        }
    }

    protected log(message: string): void {
        this.options.logger?.(message);
    }
}

/** CRON_ENABLED=false 时的空调度器：不自动触发，但支持手动 trigger。 */
class NoopCronScheduler extends BaseCronScheduler {
    start(): void {
        return;
    }

    stop(): void {
        return;
    }

    isActive(): boolean {
        return false;
    }
}

class NodeCronScheduler extends BaseCronScheduler {
    private task: cron.ScheduledTask | null = null;
    private active = false;

    start(): void {
        if (this.active) {
            return;
        }
        if (!cron.validate(this.options.expression)) {
            this.log(`[cron] 非法 CRON_SCHEDULE，已跳过：${this.options.expression}`);
            return;
        }
        this.task = cron.schedule(this.options.expression, () => {
            void this.trigger();
        });
        this.active = true;
        this.log(`[cron] 已启用自动采集与推送：${this.options.expression}`);
    }

    stop(): void {
        this.task?.stop();
        this.task = null;
        this.active = false;
    }

    isActive(): boolean {
        return this.active;
    }
}

/**
 * CRON_ENABLED=true 时才创建真实调度器；默认 false 返回空实现，测试期间不会意外触发。
 * 两种实现都暴露 status()/trigger()，供运行时查询与手动触发使用。
 */
export function createCronScheduler(options: CronSchedulerOptions): CronScheduler {
    if (!options.enabled) {
        return new NoopCronScheduler(options);
    }
    return new NodeCronScheduler(options);
}
