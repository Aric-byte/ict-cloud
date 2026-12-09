import { useState } from 'react';
import type { FormEvent } from 'react';

import { api } from '../api/client';
import { DIGEST_FREQUENCIES, TECH_STACKS } from '../api/types';
import type { DigestFrequency } from '../api/types';
import { errorMessage } from '../utils/format';

interface PortalForm {
    email: string;
    subscriberName: string;
    techStacks: string[];
    digestFrequency: DigestFrequency;
}

const DEFAULT_FORM: PortalForm = {
    email: '',
    subscriberName: '',
    techStacks: ['RDS'],
    digestFrequency: 'DAILY',
};

export function PortalView() {
    const [form, setForm] = useState<PortalForm>(DEFAULT_FORM);
    const [submitting, setSubmitting] = useState(false);
    const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
    const [verificationUrl, setVerificationUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const toggleStack = (stack: string) => {
        setForm((current) => ({
            ...current,
            techStacks: current.techStacks.includes(stack)
                ? current.techStacks.filter((entry) => entry !== stack)
                : [...current.techStacks, stack],
        }));
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setError(null);
        try {
            const subscription = await api.createSubscription({
                subscriberName: form.subscriberName,
                email: form.email,
                techStacks: form.techStacks,
                minImpactLevel: 'MEDIUM',
                digestFrequency: form.digestFrequency,
                active: true,
            });
            setSubmittedEmail(subscription.email);
            const url = subscription.verificationUrl ?? null;
            setVerificationUrl(url && /^https?:\/\//.test(url) ? url : null);
        } catch (cause) {
            setError(errorMessage(cause));
        } finally {
            setSubmitting(false);
        }
    };

    if (submittedEmail !== null) {
        return (
            <section className="view portal-view">
                <header className="view-head">
                    <div>
                        <p className="eyebrow">CHECK YOUR INBOX</p>
                        <h1>最后一步：确认这是你本人的邮箱</h1>
                        <p className="view-desc">
                            我们已向 <strong>{submittedEmail}</strong> 发送确认邮件。只有点击邮件里的链接后，订阅才会生效——他人无法用你的邮箱完成订阅。
                        </p>
                    </div>
                </header>

                <div className="panel portal-result">
                    <div className="portal-step-line">
                        <span className="portal-step done">1</span>
                        <span>提交邮箱与关注画像</span>
                        <span className="portal-step current">2</span>
                        <span>到邮箱点击确认链接</span>
                        <span className="portal-step">3</span>
                        <span>自动收到动态简报</span>
                    </div>
                    {verificationUrl ? (
                        <div className="portal-demo-link">
                            <p className="field-hint">
                                当前为本地演示模式（DRY_RUN），邮件不会真实投递。可直接点击下方链接完成验证：
                            </p>
                            <a className="primary-button" href={verificationUrl}>
                                打开确认链接
                            </a>
                        </div>
                    ) : (
                        <p className="notice success">确认邮件已通过 SMTP 发出，请前往收件箱点击链接。</p>
                    )}
                    <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                            setSubmittedEmail(null);
                            setVerificationUrl(null);
                            setForm(DEFAULT_FORM);
                        }}
                    >
                        返回修改订阅信息
                    </button>
                </div>
            </section>
        );
    }

    return (
        <section className="view portal-view">
            <header className="view-head">
                <div>
                    <p className="eyebrow">HUAWEI CLOUD WATCH</p>
                    <h1>华为云生态动态，自动送到你的邮箱</h1>
                    <p className="view-desc">
                        订阅一次，系统每天自动跟踪华为云官方公告与产品变更，按你关注的技术栈筛选后推送简报。无需值守，不会重复打扰。
                    </p>
                </div>
            </header>

            <div className="portal-benefits">
                <article className="portal-benefit">
                    <strong>官方公开源</strong>
                    <span>只采集华为云公开公告与产品动态</span>
                </article>
                <article className="portal-benefit">
                    <strong>按画像筛选</strong>
                    <span>只看你关注的技术栈与重要变更</span>
                </article>
                <article className="portal-benefit">
                    <strong>邮箱所有权验证</strong>
                    <span>必须本人确认，杜绝冒用骚扰</span>
                </article>
            </div>

            {error ? <div className="notice error">{error}</div> : null}

            <form className="panel portal-form" onSubmit={(event) => void handleSubmit(event)}>
                <div className="panel-head">
                    <h2>免费订阅</h2>
                    <span className="micro-text">提交后需邮箱确认</span>
                </div>

                <label className="field">
                    <span>接收邮箱</span>
                    <input
                        className="text-control"
                        type="email"
                        value={form.email}
                        placeholder="you@example.com"
                        required
                        onChange={(event) =>
                            setForm((current) => ({ ...current, email: event.target.value }))
                        }
                    />
                    <span className="field-hint">确认链接只会发送到这个邮箱，请填写你能访问的邮箱。</span>
                </label>

                <label className="field">
                    <span>怎么称呼你（选填）</span>
                    <input
                        className="text-control"
                        value={form.subscriberName}
                        placeholder="例如：云原生研发组"
                        onChange={(event) =>
                            setForm((current) => ({ ...current, subscriberName: event.target.value }))
                        }
                    />
                </label>

                <fieldset className="field">
                    <legend>关注技术栈（可多选，不选则接收全部）</legend>
                    <div className="checkbox-grid">
                        {TECH_STACKS.map((stack) => (
                            <label className="checkbox-item" key={stack}>
                                <input
                                    type="checkbox"
                                    checked={form.techStacks.includes(stack)}
                                    onChange={() => toggleStack(stack)}
                                />
                                <span>{stack}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                <label className="field">
                    <span>推送频率</span>
                    <select
                        className="select-control"
                        value={form.digestFrequency}
                        onChange={(event) =>
                            setForm((current) => ({
                                ...current,
                                digestFrequency: event.target.value as DigestFrequency,
                            }))
                        }
                    >
                        {DIGEST_FREQUENCIES.map((frequency) => (
                            <option value={frequency} key={frequency}>
                                {frequency === 'IMMEDIATE' ? '有新动态即时推送' : '每日摘要（推荐）'}
                            </option>
                        ))}
                    </select>
                    <span className="field-hint">每日摘要会在每天 09:00 合并发送；即时推送只在新动态入库后发送。</span>
                </label>

                <button type="submit" className="primary-button full-width" disabled={submitting}>
                    {submitting ? '提交中…' : '提交订阅并发送确认邮件'}
                </button>
            </form>
        </section>
    );
}
