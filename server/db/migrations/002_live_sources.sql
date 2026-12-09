-- 002_live_sources.sql — 修复失效默认采集源（幂等）
-- 原 HUAWEI_CLOUD_PRODUCT_NEWS 指向 /notice/（HTTP 404），
-- 原 HUAWEI_DEVELOPER_BLOG_RSS 指向开发者首页（SPA，无 RSS 条目）。
-- 两者改为复用华为云官网公告页自身调用的公开 JSON 接口（PORTAL_JSON）。

DO $$
DECLARE
  constraint_name name;
BEGIN
  FOR constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'pulse_source'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%source_type%'
  LOOP
    EXECUTE format('ALTER TABLE pulse_source DROP CONSTRAINT %I', constraint_name);
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'pulse_source'::regclass
      AND conname = 'pulse_source_source_type_check'
  ) THEN
    ALTER TABLE pulse_source ADD CONSTRAINT pulse_source_source_type_check
      CHECK (source_type IN ('RSS', 'HTML', 'FIXTURE', 'PORTAL_JSON'));
  END IF;
END $$;

UPDATE pulse_source
SET source_type = 'PORTAL_JSON',
    name = '华为云产品动态公告（官方公开接口）',
    url = 'https://www.huaweicloud.com/notice.html',
    last_status = NULL
WHERE code = 'HUAWEI_CLOUD_PRODUCT_NEWS';

UPDATE pulse_source
SET source_type = 'PORTAL_JSON',
    name = '华为云产品公告-产品类（官方公开接口）',
    url = 'https://www.huaweicloud.com/notice.html?type=product',
    last_status = NULL
WHERE code = 'HUAWEI_DEVELOPER_BLOG_RSS';
