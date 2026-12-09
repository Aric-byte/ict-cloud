import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const SQL = readFileSync(new URL('../db/migrations/001_init.sql', import.meta.url), 'utf8');
const LIVE_SOURCES_SQL = readFileSync(
    new URL('../db/migrations/002_live_sources.sql', import.meta.url),
    'utf8',
);
const VERIFICATION_SQL = readFileSync(
    new URL('../db/migrations/004_subscription_verification.sql', import.meta.url),
    'utf8',
);

const REQUIRED_TABLES = [
    'pulse_source',
    'pulse_item',
    'pulse_snapshot_diff',
    'pulse_subscription',
    'pulse_delivery_log',
];

describe('001_init.sql 幂等迁移', () => {
    it('五张业务表全部使用 IF NOT EXISTS', () => {
        for (const table of REQUIRED_TABLES) {
            expect(SQL).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
        }
        expect(SQL).not.toMatch(/CREATE TABLE\s+(?!IF NOT EXISTS)/);
    });

    it('content_sha256 具备唯一索引保障内容级去重', () => {
        expect(SQL).toContain(
            'CREATE UNIQUE INDEX IF NOT EXISTS ux_pulse_item_content_sha256 ON pulse_item (content_sha256)',
        );
    });

    it('内置 3 个合规公开默认源且种子写入幂等', () => {
        expect(SQL).toContain("'HUAWEI_CLOUD_PRODUCT_NEWS'");
        expect(SQL).toContain("'HUAWEI_DEVELOPER_BLOG_RSS'");
        expect(SQL).toContain("'LOCAL_FIXTURE_DEMO'");
        expect(SQL).toContain('ON CONFLICT (code) DO NOTHING');
    });

    it('迁移文件不包含明文凭据赋值', () => {
        expect(SQL).not.toMatch(/MAAS_API_KEY\s*=\s*[^<\s]/i);
        expect(SQL).not.toMatch(/postgres(?:ql)?:\/\/[^:\s/]+:[^<@\s]/i);
        expect(SQL).not.toMatch(/MAIL_PASS\s*=\s*[^<\s]/i);
    });
});

describe('002_live_sources.sql 幂等修复采集源', () => {
    it('扩展 source_type 约束并修复两个失效默认源', () => {
        expect(LIVE_SOURCES_SQL).toContain("'PORTAL_JSON'");
        expect(LIVE_SOURCES_SQL).toContain(
            'url = \'https://www.huaweicloud.com/notice.html\'',
        );
        expect(LIVE_SOURCES_SQL).toContain('?type=product');
        expect(LIVE_SOURCES_SQL).toContain("WHERE code = 'HUAWEI_CLOUD_PRODUCT_NEWS'");
        expect(LIVE_SOURCES_SQL).toContain("WHERE code = 'HUAWEI_DEVELOPER_BLOG_RSS'");
    });

    it('不修改历史迁移且全部语句幂等', () => {
        expect(SQL).not.toContain('PORTAL_JSON');
        expect(LIVE_SOURCES_SQL).toContain('DROP CONSTRAINT');
        expect(LIVE_SOURCES_SQL).toContain('IF NOT EXISTS');
        expect(LIVE_SOURCES_SQL).not.toContain('CREATE TABLE');
    });
});

describe('004_subscription_verification.sql 邮箱验证迁移', () => {
    it('新增验证字段且全部使用 IF NOT EXISTS', () => {
        expect(VERIFICATION_SQL).toContain(
            'ALTER TABLE pulse_subscription ADD COLUMN IF NOT EXISTS verification_token_hash TEXT',
        );
        expect(VERIFICATION_SQL).toContain(
            'ALTER TABLE pulse_subscription ADD COLUMN IF NOT EXISTS verification_expires_at TIMESTAMPTZ',
        );
        expect(VERIFICATION_SQL).toContain(
            'ALTER TABLE pulse_subscription ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ',
        );
        expect(VERIFICATION_SQL).toContain(
            'CREATE INDEX IF NOT EXISTS ix_pulse_subscription_token_hash',
        );
    });

    it('存量订阅视为已验证且迁移可重复执行', () => {
        expect(VERIFICATION_SQL).toContain('COALESCE(verified_at, created_at)');
        expect(VERIFICATION_SQL).not.toContain('DROP TABLE');
    });
});