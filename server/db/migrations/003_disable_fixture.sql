-- 003_disable_fixture.sql — 禁用演示 Fixture 运行时源，清理已入库的假数据（幂等）
--
-- 背景：LOCAL_FIXTURE_DEMO 默认 enabled=true，每次 collect 都会把 3 条演示样本
-- 写入 pulse_item。这些样本 url 为 https://www.huaweicloud.com/notice/fixture-*（HTTP 404），
-- 且 created_at 最新，导致 recentItems() 取最近条目时优先选中它们，
-- 使邮件简报与 /ask 问答引用到无法跳转的假链接。
--
-- 处理：禁用该源使其不再被采集；删除其已入库条目（pulse_snapshot_diff 通过
-- 外键 ON DELETE CASCADE 自动清理）。Fixture 的代码、测试与样本文件全部保留，
-- 仅在需要离线演示时可手动重新启用本源。

UPDATE pulse_source
SET enabled = FALSE,
    last_status = NULL
WHERE code = 'LOCAL_FIXTURE_DEMO';

DELETE FROM pulse_item
WHERE source_id IN (
  SELECT id FROM pulse_source WHERE code = 'LOCAL_FIXTURE_DEMO'
);
