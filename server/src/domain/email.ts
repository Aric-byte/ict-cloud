import type {
    DeliveryMode,
    ImpactLevel,
    PulseItem,
    SnapshotDiff,
    Subscription,
} from './types.js';
import { sanitizeExternalText } from './sanitize.js';
import { isSafeHttpUrl } from './url.js';

const IMPACT_LABELS: Record<ImpactLevel, string> = {
    HIGH: '高影响',
    MEDIUM: '中影响',
    INFO: '资讯',
};

const IMPACT_COLORS: Record<ImpactLevel, string> = {
    HIGH: '#b42318',
    MEDIUM: '#b54708',
    INFO: '#175cd3',
};

export interface DigestEmailInput {
    subscription: Subscription;
    items: PulseItem[];
    diffs: SnapshotDiff[];
    deliveryMode: DeliveryMode;
    generatedAt: Date;
    isTest?: boolean;
}

export interface RenderedDigestEmail {
    subject: string;
    html: string;
    text: string;
}

/**
 * 严格 HTML 实体转义，所有外部内容进入 HTML 前必须经过此函数。
 */
export function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function safeHref(rawUrl: string): string | null {
    if (!isSafeHttpUrl(rawUrl)) {
        return null;
    }
    return escapeHtml(rawUrl.trim());
}

function safeText(value: string): string {
    return escapeHtml(sanitizeExternalText(value));
}

function formatDate(value: Date): string {
    return value.toISOString().slice(0, 10);
}

function sanitizeSubject(value: string): string {
    return value.replace(/[\r\n]+/g, ' ').trim().slice(0, 180);
}

function renderDiffBlock(diffs: readonly SnapshotDiff[]): string {
    const diff = diffs[0];
    if (!diff) {
        return '';
    }

    const added = diff.addedLines
        .slice(0, 10)
        .map((line) => `<li class="diff-add">+ ${safeText(line)}</li>`)
        .join('');
    const removed = diff.removedLines
        .slice(0, 10)
        .map((line) => `<li class="diff-remove">- ${safeText(line)}</li>`)
        .join('');

    return `
      <div class="diff">
        <div class="diff-title">变更摘要</div>
        <p>${safeText(diff.diffSummary)}</p>
        <ul>${added}${removed}</ul>
      </div>`;
}

function renderItem(item: PulseItem, diffs: readonly SnapshotDiff[]): string {
    const title = safeText(item.title);
    const href = safeHref(item.url);
    const titleHtml = href
        ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${title}</a>`
        : title;
    const stacks = item.techStacks.map((stack) => safeText(stack)).join(' / ') || '通用';
    const advice = item.actionAdvice
        .map((entry) => `<li>${safeText(entry)}</li>`)
        .join('');
    const impactLabel = IMPACT_LABELS[item.impactLevel];
    const impactColor = IMPACT_COLORS[item.impactLevel];

    return `
      <article class="item">
        <div class="item-head">
          <span class="impact" style="background:${impactColor}">${impactLabel}</span>
          <span class="stacks">${stacks}</span>
        </div>
        <h2>${titleHtml}</h2>
        <p class="summary">${safeText(item.aiSummary)}</p>
        ${advice ? `<div class="advice"><div class="section-label">开发者行动建议</div><ul>${advice}</ul></div>` : ''}
        ${renderDiffBlock(diffs)}
      </article>`;
}

function buildPlainText(
    input: DigestEmailInput,
    subscriptionName: string,
): string {
    const lines: string[] = [
        'HuaweiPulse Agent 华为云生态动态简报',
        `订阅者：${subscriptionName}`,
        `生成时间：${input.generatedAt.toISOString()}`,
        `投递模式：${input.deliveryMode}`,
        '',
    ];

    for (const item of input.items) {
        lines.push(`[${item.impactLevel}] ${sanitizeExternalText(item.title)}`);
        lines.push(`技术栈：${item.techStacks.join(' / ') || '通用'}`);
        lines.push(`摘要：${sanitizeExternalText(item.aiSummary)}`);
        for (const advice of item.actionAdvice) {
            lines.push(`- ${sanitizeExternalText(advice)}`);
        }
        if (isSafeHttpUrl(item.url)) {
            lines.push(`原文：${item.url.trim()}`);
        }
        lines.push('');
    }

    lines.push('本邮件由 HuaweiPulse Agent 生成，外部内容已做安全清洗。');
    return lines.join('\n');
}

/**
 * 响应式 HTML 邮件简报生成器（纯函数）。
 * 标题、摘要、行动建议、Diff 与 URL 全部经过实体转义与 http/https 白名单校验。
 */
/**
 * 邮箱确认链接点击后的结果页。文案全部来自服务端固定字符串，
 * 动态消息一律实体转义，避免通过查询参数注入脚本。
 */
export function renderVerificationResultPage(success: boolean, message: string): string {
    const safeMessage = escapeHtml(message);
    const heading = success ? '订阅已确认' : '确认失败';
    const detail = success
        ? '邮箱所有权验证通过，后续动态将按您选择的频率自动发送到这个邮箱。'
        : safeMessage;
    const color = success ? '#067647' : '#b42318';

    return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${heading} · HuaweiPulse</title>
<style>
  body { margin: 0; padding: 40px 16px; background: #f4f6f8; color: #1d2939; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; }
  .card { max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 14px; padding: 32px; }
  h1 { margin: 0 0 16px; font-size: 22px; color: ${color}; }
  p { line-height: 1.8; font-size: 14px; color: #344054; }
  a { display: inline-block; margin-top: 18px; color: #1769e0; }
</style>
</head>
<body>
  <div class="card">
    <h1>${heading}</h1>
    <p>${detail}</p>
    <a href="/">返回 HuaweiPulse 首页</a>
  </div>
</body>
</html>`;
}

export interface VerificationEmailInput {
    subscriberName: string;
    email: string;
    verificationUrl: string;
    deliveryMode: DeliveryMode;
    expiresAt: Date;
}

/**
 * 邮箱所有权确认邮件（纯函数）。确认链接只发给提交邮箱的所有者，
 * 未点击前订阅不会进入任何推送流程，从根本上阻止冒用他人邮箱。
 */
export function renderVerificationEmail(input: VerificationEmailInput): RenderedDigestEmail {
    const name = safeText(input.subscriberName || '华为云开发者');
    const address = safeText(input.email);
    const href = safeHref(input.verificationUrl);
    const expires = escapeHtml(input.expiresAt.toISOString().slice(0, 16).replace('T', ' '));
    const button = href
        ? `<a class="button" href="${href}" target="_blank" rel="noopener noreferrer">确认邮箱并启用订阅</a>`
        : '<p class="alert">确认链接无效，请重新提交订阅。</p>';

    return {
        subject: '[HuaweiPulse] 请确认您的订阅邮箱',
        text: [
            `${name}，您好：`,
            '',
            `您（${address}）已提交 HuaweiPulse 华为云生态动态订阅。`,
            '为确认这是本人操作并防止他人冒用您的邮箱，请点击下面的链接完成验证：',
            '',
            href ?? '（确认链接无效，请重新提交订阅）',
            '',
            `链接有效期至 ${expires} UTC，过期后需重新提交。`,
            '若并非您本人提交，请忽略本邮件，无需任何操作。',
        ].join('\n'),
        html: `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>确认 HuaweiPulse 订阅邮箱</title>
<style>
  body { margin: 0; padding: 0; background: #f4f6f8; color: #1d2939; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; }
  .wrap { max-width: 600px; margin: 0 auto; padding: 24px 14px 36px; }
  .card { background: #ffffff; border-radius: 14px; padding: 28px; }
  h1 { margin: 0 0 16px; font-size: 22px; color: #0b3b8c; }
  p { margin: 0 0 12px; line-height: 1.8; font-size: 14px; color: #344054; }
  .button { display: inline-block; margin: 18px 0; padding: 12px 26px; border-radius: 8px; background: #1769e0; color: #ffffff !important; text-decoration: none; font-size: 15px; }
  .meta { margin-top: 20px; padding-top: 14px; border-top: 1px solid #eaecf0; color: #667085; font-size: 12px; line-height: 1.7; }
  .alert { color: #b42318; }
  .link { word-break: break-all; color: #475467; font-size: 12px; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <h1>确认订阅邮箱</h1>
      <p>${name}，您好：</p>
      <p>您（${address}）已提交 HuaweiPulse 华为云生态动态订阅。为确认这是本人操作、防止他人冒用您的邮箱，请点击下方按钮完成验证：</p>
      ${button}
      <p class="link">若按钮无法点击，请复制以下地址到浏览器：<br />${href ?? '（无效链接）'}</p>
      <p class="meta">链接有效期至 ${expires} UTC，过期后需重新提交。若并非您本人提交，请忽略本邮件，无需任何操作。<br />投递模式：${escapeHtml(input.deliveryMode)}</p>
    </div>
  </div>
</body>
</html>`,
    };
}

export function renderDigestEmail(input: DigestEmailInput): RenderedDigestEmail {
    const subscriptionName = safeText(input.subscription.subscriberName || '华为云开发者');
    const date = formatDate(input.generatedAt);
    const diffsByItem = new Map<string, SnapshotDiff[]>();
    for (const diff of input.diffs) {
        const current = diffsByItem.get(diff.itemId) ?? [];
        current.push(diff);
        diffsByItem.set(diff.itemId, current);
    }

    const highCount = input.items.filter((item) => item.impactLevel === 'HIGH').length;
    const testLabel = input.isTest ? '<span class="test-badge">测试简报</span>' : '';
    const itemCards = input.items
        .map((item) => renderItem(item, diffsByItem.get(item.id) ?? []))
        .join('\n');

    const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>HuaweiPulse Agent 华为云生态动态简报</title>
<style>
  body { margin: 0; padding: 0; background: #f4f6f8; color: #1d2939; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; }
  .wrap { max-width: 720px; margin: 0 auto; padding: 24px 14px 36px; }
  .header { background: linear-gradient(135deg, #0b3b8c, #1769e0); color: #ffffff; border-radius: 14px; padding: 24px; }
  .header h1 { margin: 0 0 8px; font-size: 22px; }
  .header p { margin: 0; font-size: 13px; opacity: 0.9; }
  .test-badge { display: inline-block; margin-left: 8px; background: #fffaeb; color: #b54708; border-radius: 999px; padding: 2px 8px; font-size: 12px; }
  .item { background: #ffffff; border-radius: 12px; padding: 20px; margin-top: 16px; box-shadow: 0 1px 3px rgba(16, 24, 40, 0.08); }
  .item-head { display: flex; gap: 10px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; }
  .impact { color: #ffffff; border-radius: 999px; padding: 3px 10px; font-size: 12px; }
  .stacks { color: #475467; font-size: 12px; }
  .item h2 { margin: 0 0 10px; font-size: 18px; line-height: 1.5; }
  .item h2 a { color: #0b3b8c; text-decoration: none; }
  .summary { margin: 0; color: #344054; line-height: 1.7; font-size: 14px; }
  .section-label, .diff-title { margin: 14px 0 6px; color: #475467; font-size: 12px; font-weight: 600; }
  .advice ul, .diff ul { margin: 0; padding-left: 20px; color: #344054; font-size: 13px; line-height: 1.7; }
  .diff { margin-top: 14px; padding: 12px; background: #f9fafb; border-radius: 8px; }
  .diff p { margin: 0 0 6px; font-size: 13px; color: #475467; }
  .diff-add { color: #067647; }
  .diff-remove { color: #b42318; }
  .footer { margin-top: 22px; color: #667085; font-size: 12px; line-height: 1.7; text-align: center; }
  @media (max-width: 600px) {
    .wrap { padding: 12px 8px 24px; }
    .header, .item { padding: 16px; }
    .item h2 { font-size: 16px; }
  }
</style>
</head>
<body>
  <div class="wrap">
    <header class="header">
      <h1>HuaweiPulse Agent 华为云生态动态简报${testLabel}</h1>
      <p>订阅者：${subscriptionName} ｜ ${date} ｜ 投递模式：${input.deliveryMode}</p>
      <p>本期共 ${input.items.length} 条动态${highCount > 0 ? `，其中高影响 ${highCount} 条` : ''}。</p>
    </header>
    ${itemCards}
    <footer class="footer">
      本邮件由 HuaweiPulse Agent 自动生成。外部标题、摘要、行动建议、Diff 与链接均已进行 HTML 实体转义与 http/https 协议白名单校验。<br />
      谨慎点击外部链接，业务变更请以华为云官方公告为准。
    </footer>
  </div>
</body>
</html>`;

    const subject = sanitizeSubject(
        `[HuaweiPulse]${input.isTest ? '[测试]' : ''}` +
        `${highCount > 0 ? `[${highCount} HIGH]` : ''} 华为云生态动态简报 ${date}`,
    );

    return {
        subject,
        html,
        text: buildPlainText(input, sanitizeExternalText(input.subscription.subscriberName)),
    };
}