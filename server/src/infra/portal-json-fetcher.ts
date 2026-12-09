import type { FetchOptions, SourceFetcher } from '../domain/ports.js';
import type { PulseSource, RawContentItem } from '../domain/types.js';
import { isSafeHttpUrl, normalizeHttpUrl } from '../domain/url.js';

/** 华为云官网公告页自身使用的公开 JSON 接口，无需登录或凭据。 */
export const HUAWEI_PORTAL_API =
    'https://portal.huaweicloud.com/rest/portalobjectservice/v1/action/execute';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOfficialUrl(value: string): boolean {
    try {
        const parsed = new URL(value);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            return false;
        }
        return parsed.hostname === 'huaweicloud.com' || parsed.hostname.endsWith('.huaweicloud.com');
    } catch {
        return false;
    }
}

function parsePortalDate(value: unknown): string | null {
    if (typeof value !== 'string' || value.trim().length === 0) {
        return null;
    }
    const normalized = value.trim().replace(' ', 'T');
    const withZone = /[Zz]|[+-]\d{2}:?\d{2}$/.test(normalized)
        ? normalized
        : `${normalized}+08:00`;
    const parsed = new Date(withZone);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function firstText(value: unknown): string {
    if (typeof value === 'string') {
        return value.trim();
    }
    if (typeof value === 'number') {
        return String(value);
    }
    return '';
}

function buildRequestBody(source: PulseSource, options: FetchOptions): string {
    const url = new URL(source.url);
    const noticeType =
        url.searchParams.get('type') ?? url.searchParams.get('noticeType') ?? '';
    const params = [
        { key: 'site', value: 'china' },
        { key: 'lang', value: 'zh-cn' },
        { key: 'pageNumber', value: 1 },
        { key: 'pageSize', value: Math.min(options.maxItems, 50) },
        { key: 'noticeType', value: noticeType },
        { key: 'search', value: '' },
        { key: 'startTime', value: '1997-01' },
        { key: 'endTime', value: '2099-01' },
    ];
    return JSON.stringify({
        branchName: 'Production',
        service: 'MetaPEP',
        name: 'es_notice_list_china_zh-cn',
        params: JSON.stringify(params),
    });
}

function mapRecords(records: readonly unknown[]): RawContentItem[] {
    const items: RawContentItem[] = [];
    const seen = new Set<string>();
    for (const entry of records) {
        if (!isRecord(entry)) {
            continue;
        }
        const ext = isRecord(entry.extendMap) ? entry.extendMap : {};
        const title = firstText(ext.contentTitle) || firstText(entry.name);
        const url = normalizeHttpUrl(firstText(ext.url));
        if (!title || !url || !isOfficialUrl(url) || seen.has(url)) {
            continue;
        }
        seen.add(url);
        const type = firstText(ext.contentType_label);
        const publishedAt = parsePortalDate(ext.contentTime ?? entry.creationDate);
        items.push({
            externalId: firstText(entry.code) || firstText(entry.id) || url,
            title,
            url,
            publishedAt,
            // 内容指纹对所有源稳定一致：同一公告不会被重复入库。
            content: [title, publishedAt ?? '', type].filter(Boolean).join('\n'),
        });
    }
    items.sort((a, b) => String(b.publishedAt ?? '').localeCompare(String(a.publishedAt ?? '')));
    return items;
}

/**
 * 华为云官方公开公告 JSON 采集器：
 * 复用官网公告页自身调用的公开接口，带超时、条目上限、官方域名白名单与失败容错。
 * 不做登录绕过、Cookie 窃取或反爬绕过。
 */
export class PortalJsonFetcher implements SourceFetcher {
    readonly kind = 'PORTAL_JSON' as const;

    constructor(private readonly fetchImpl: typeof fetch = fetch) {}

    supports(source: PulseSource): boolean {
        return source.sourceType === 'PORTAL_JSON';
    }

    async fetch(source: PulseSource, options: FetchOptions): Promise<RawContentItem[]> {
        if (!isSafeHttpUrl(source.url) || !isOfficialUrl(source.url)) {
            throw new Error(`采集源 URL 不是合法的华为云官方 http/https 地址：${source.code}`);
        }

        let response: Response;
        try {
            response = await this.fetchImpl(HUAWEI_PORTAL_API, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: buildRequestBody(source, options),
                signal: AbortSignal.timeout(options.timeoutMs),
            });
        } catch (error) {
            const reason = error instanceof Error ? error.message : '未知网络错误';
            throw new Error(`官方公告接口请求失败：${source.code}：${reason}`);
        }

        if (!response.ok) {
            throw new Error(`官方公告接口响应异常：${source.code}：HTTP ${response.status}`);
        }

        const text = await response.text();
        if (text.length > 5_000_000) {
            throw new Error(`官方公告接口返回内容超出大小上限：${source.code}`);
        }

        let payload: unknown;
        try {
            payload = JSON.parse(text);
        } catch {
            throw new Error(`官方公告接口返回非 JSON：${source.code}`);
        }

        if (!isRecord(payload) || (payload.status !== 'SUCCESS' && payload.status !== true)) {
            throw new Error(`官方公告接口返回状态异常：${source.code}`);
        }
        const data = isRecord(payload.data) ? payload.data : null;
        if (!data || !Array.isArray(data.records)) {
            throw new Error(`官方公告接口返回结构异常：${source.code}`);
        }

        const items = mapRecords(data.records).slice(0, options.maxItems);
        if (items.length === 0) {
            throw new Error(`官方公开接口未解析到有效公告：${source.code}`);
        }
        return items;
    }
}
