import type { SchedulerPort } from '../domain/ports.js';
import type { SchedulerRunResult, SchedulerStatus } from '../domain/types.js';

/**
 * 定时调度应用服务：只通过 domain/ports.ts 的 SchedulerPort 编排，
 * 不感知 node-cron 实现细节，供 HTTP 路由查询状态与手动触发。
 */
export class SchedulerService {
    constructor(private readonly scheduler: SchedulerPort) { }

    status(): SchedulerStatus {
        return this.scheduler.status();
    }

    trigger(): Promise<SchedulerRunResult> {
        return this.scheduler.trigger();
    }
}
