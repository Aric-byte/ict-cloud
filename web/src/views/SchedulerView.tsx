import { useCallback, useEffect, useState } from 'react';

import { api } from '../api/client';
import type { SchedulerStatus } from '../api/types';
import { errorMessage, formatDate } from '../utils/format';

const OUTCOME_LABEL: Record<string, string> = {
    SUCCESS: '成功',
    FAILED: '失败',
    SKIPPED: '已跳过',
};

export function SchedulerView() {
    const [status, setStatus] = useState<SchedulerStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [running, setRunning] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            setStatus(await api.schedulerStatus());
        } catch (cause) {
            setError(errorMessage(cause));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
        const timer = window.setInterval(() => void load(), 30_000);
        return () => window.clearInterval(timer);
    }, [load]);

    const runNow = async () => {
        setRunning(true);
        setError(null);
        setNotice(null);
        try {
            const result = await api.schedulerRun();
            setNotice(
                result.triggered
                    ? `本轮执行完成：${OUTCOME_LABEL[result.outcome] ?? result.outcome}`
                    : (result.message ?? '本轮未执行'),
            );
            await load();
        } catch (cause) {
            setError(errorMessage(cause));
        } finally {
            setRunning(false);
        }
    };

    return (
        <section className="view">
            <header className="view-head">
                <div>
                    <p className="eyebrow">SCHEDULER</p>
                    <h1>定时推送中心</h1>
                    <p className="view-desc">
                        采集与推送由服务端定时任务驱动，运行不依赖工作台页面是否打开。下方展示真实调度状态，可手动执行一轮验证。
                    </p>
                </div>
                <div className="view-actions">
                    <button type="button" className="ghost-button" onClick={() => void load()} disabled={loading}>
                        刷新状态
                    </button>
                    <button
                        type="button"
                        className="primary-button"
                        onClick={() => void runNow()}
                        disabled={running || status?.busy === true}
                    >
                        {running ? '执行中…' : '立即执行一轮'}
                    </button>
                </div>
            </header>

            {notice ? <div className="notice success">{notice}</div> : null}
            {error ? <div className="notice error">{error}</div> : null}

            <div className="status-grid scheduler-grid">
                <article className="status-card tone-good">
                    <span className="status-dot" aria-hidden="true" />
                    <div>
                        <p className="status-label">自动调度</p>
                        <strong>{status?.active ? '运行中' : '未启用'}</strong>
                        <p className="status-hint">{status?.enabled ? '按 CRON_SCHEDULE 执行' : 'CRON_ENABLED=false'}</p>
                    </div>
                </article>
                <article className="status-card tone-good">
                    <span className="status-dot" aria-hidden="true" />
                    <div>
                        <p className="status-label">调度表达式</p>
                        <strong>{status?.expression ?? '读取中'}</strong>
                        <p className="status-hint">每天 09:00 默认执行</p>
                    </div>
                </article>
                <article className="status-card tone-good">
                    <span className="status-dot" aria-hidden="true" />
                    <div>
                        <p className="status-label">累计执行</p>
                        <strong>{status?.runCount ?? 0} 轮</strong>
                        <p className="status-hint">{status?.busy ? '当前有任务在执行' : '当前空闲'}</p>
                    </div>
                </article>
                <article className="status-card tone-good">
                    <span className="status-dot" aria-hidden="true" />
                    <div>
                        <p className="status-label">上次结果</p>
                        <strong>{status?.lastOutcome ? OUTCOME_LABEL[status.lastOutcome] : '尚未执行'}</strong>
                        <p className="status-hint">
                            {status?.lastRunAt ? formatDate(status.lastRunAt) : '等待首次执行'}
                        </p>
                    </div>
                </article>
            </div>

            <div className="panel scheduler-note">
                <h2>频率如何生效</h2>
                <p>
                    <strong>每日摘要</strong>：只在每天 09:00 的定时任务中合并推送一次，不会因反复采集而打扰用户。
                </p>
                <p>
                    <strong>即时推送</strong>：新动态采集入库后立即推送一次，相同动态有投递去重，不会重复发送。
                </p>
                <p>
                    只有邮箱所有权已确认的订阅才会进入上述任一窗口；待确认订阅不会收到任何简报。
                </p>
            </div>
        </section>
    );
}
