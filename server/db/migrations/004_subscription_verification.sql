-- 004_subscription_verification.sql
-- 订阅邮箱所有权验证：提交邮箱后必须点击确认链接才进入推送流程。
-- 令牌只存 SHA-256 哈希，明文令牌仅出现在确认邮件链接中。全部语句幂等。

ALTER TABLE pulse_subscription ADD COLUMN IF NOT EXISTS verification_token_hash TEXT;
ALTER TABLE pulse_subscription ADD COLUMN IF NOT EXISTS verification_expires_at TIMESTAMPTZ;
ALTER TABLE pulse_subscription ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ix_pulse_subscription_token_hash
  ON pulse_subscription (verification_token_hash);

-- 存量订阅（迁移前创建）视为已验证，避免历史订阅全部失效；已验证记录保持不变。
UPDATE pulse_subscription
   SET verified_at = COALESCE(verified_at, created_at)
 WHERE verified_at IS NULL;
