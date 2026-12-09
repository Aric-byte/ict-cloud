import { describe, expect, it } from 'vitest';

import type { PulseSource } from '../src/domain/types.js';
import {
    HUAWEI_PORTAL_API,
    PortalJsonFetcher,
} from '../src/infra/portal-json-fetcher.js';

function makeSource(overrides: Partial<PulseSource> = {}): PulseSource {
    return {
        id: '1',
        code: 'HUAWEI_CLOUD_PRODUCT_NEWS',
        name: '华为云产品动态公告',
        sourceType: 'PORTAL_JSON',
        url: 'https://www.huaweicloud.com/notice.html',
        defaultStacks: ['ECS', 'RDS'],
        enabled: true,
        lastFetchedAt: null,
        lastStatus: null,
        createdAt: '2026-12-07T00:00:00.000Z',
        ...overrides,
    };
}

const OPTIONS = { timeoutMs: 1000, maxItems: 20 };

function payloadResponse(payload: unknown, status = 200): Response {
    return new Response(JSON.stringify(payload), { status });
}

function noticePayload(): unknown {
    return {
        status: 'SUCCESS',
        data: {
            totalRecords: 2,
            totalPages: 1,
            records: [
                {
                    code: '681547127596335104',
                    extendMap: {
                        contentTitle: '华为云 RDS 停售通知',
                        contentTime: '2026-12-04 17:04:29',
                        contentType_label: '产品公告',
                        url: 'https://www.huaweicloud.com/notice/20261204171257758.html',
                    },
                },
                {
                    code: '681547127596335105',
                    extendMap: {
                        contentTitle: '外部站点链接应被忽略',
                        contentTime: '2026-12-05 10:00:00',
                        contentType_label: '产品公告',
                        url: 'https://evil.example.com/phishing',
                    },
                },
            ],
        },
    };
}

describe('PortalJsonFetcher 华为云官方公开公告采集器', () => {
    it('仅支持 PORTAL_JSON 源类型', () => {
        const fetcher = new PortalJsonFetcher();
        expect(fetcher.kind).toBe('PORTAL_JSON');
        expect(fetcher.supports(makeSource())).toBe(true);
        expect(fetcher.supports(makeSource({ sourceType: 'HTML' }))).toBe(false);
        expect(fetcher.supports(makeSource({ sourceType: 'RSS' }))).toBe(false);
    });

    it('解析官方公告、过滤非官方链接并遵守条目上限', async () => {
        let capturedUrl = '';
        let capturedBody = '';
        const fetchImpl: typeof fetch = async (input, init) => {
            capturedUrl = String(input);
            capturedBody = String(init?.body ?? '');
            return payloadResponse(noticePayload());
        };

        const items = await new PortalJsonFetcher(fetchImpl).fetch(
            makeSource(),
            { ...OPTIONS, maxItems: 1 },
        );

        expect(capturedUrl).toBe(HUAWEI_PORTAL_API);
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({
            title: '华为云 RDS 停售通知',
            url: 'https://www.huaweicloud.com/notice/20261204171257758.html',
            publishedAt: '2026-12-04T09:04:29.000Z',
            content: '华为云 RDS 停售通知\n2026-12-04T09:04:29.000Z\n产品公告',
        });

        const body = JSON.parse(capturedBody) as {
            name: string;
            params: string;
        };
        const params = JSON.parse(body.params) as Array<{ key: string; value: unknown }>;
        expect(body.name).toBe('es_notice_list_china_zh-cn');
        expect(params.find((param) => param.key === 'pageSize')?.value).toBe(1);
    });

    it('将源 URL 中的 type 参数映射为官方 noticeType 过滤', async () => {
        let capturedBody = '';
        const fetchImpl: typeof fetch = async (_input, init) => {
            capturedBody = String(init?.body ?? '');
            return payloadResponse(noticePayload());
        };

        await new PortalJsonFetcher(fetchImpl).fetch(
            makeSource({ url: 'https://www.huaweicloud.com/notice.html?type=product' }),
            OPTIONS,
        );

        const body = JSON.parse(capturedBody) as { params: string };
        const params = JSON.parse(body.params) as Array<{ key: string; value: unknown }>;
        expect(params.find((param) => param.key === 'noticeType')?.value).toBe('product');
    });

    it('拒绝非华为云官方域名的采集源', async () => {
        const fetchImpl: typeof fetch = async () => {
            throw new Error('不应发起请求');
        };
        await expect(
            new PortalJsonFetcher(fetchImpl).fetch(
                makeSource({ url: 'https://evil.example.com/notice.html' }),
                OPTIONS,
            ),
        ).rejects.toThrow('合法的华为云官方');
    });

    it('接口状态异常、无有效条目或 HTTP 失败时明确报错', async () => {
        const badStatus: typeof fetch = async () => payloadResponse({ status: 'FAILED', data: {} });
        const emptyRecords: typeof fetch = async () =>
            payloadResponse({ status: 'SUCCESS', data: { records: [] } });
        const httpError: typeof fetch = async () => payloadResponse({}, 503);
        const nonJson: typeof fetch = async () => new Response('not json', { status: 200 });

        await expect(new PortalJsonFetcher(badStatus).fetch(makeSource(), OPTIONS)).rejects.toThrow(
            '状态异常',
        );
        await expect(
            new PortalJsonFetcher(emptyRecords).fetch(makeSource(), OPTIONS),
        ).rejects.toThrow('未解析到有效公告');
        await expect(new PortalJsonFetcher(httpError).fetch(makeSource(), OPTIONS)).rejects.toThrow(
            'HTTP 503',
        );
        await expect(new PortalJsonFetcher(nonJson).fetch(makeSource(), OPTIONS)).rejects.toThrow(
            '非 JSON',
        );
    });
});
