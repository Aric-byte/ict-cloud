# 补充交接：清理演示 Fixture 假链接（码道操作指令）

> 面向：华为云码道（CodeArts 代码智能体）
> 任务性质：**缺陷修复收尾 + 现场验证**，仅操作数据库与验证，不改业务代码
> 前置状态（2026-12-07 实测）：`003_disable_fixture.sql` 迁移已本地验证通过，PostgreSQL 已连阿里云 RDS，3100 实例 `/health` = ok
> 红线：先读后写、凭据零泄漏、不伪造结果、不擅自 `git commit`

---

## 0. 背景（为什么要做）

2026-12-07 邮件联调发现：发给用户的测试简报里有 3 个"原文"链接打不开。

- 假链接形如 `https://www.huaweicloud.com/notice/fixture-codearts-update`，实测 **HTTP 404**；真实公告链接（如 `.../20261021100510216.html`）实测 **HTTP 200**。
- 根因不是链接转义，而是演示数据混进了真实链路：
  1. `LOCAL_FIXTURE_DEMO` 源默认 `enabled=true`，每次 collect 都把 3 条 Fixture 样本写入 `pulse_item`；
  2. 这 3 条 `created_at` 最新，`listItems` 按 `created_at DESC` 排序，恰好排在最前；
  3. `sendTest` 取 `recentItems()` 前 3 条、`/ask` 取前 50 条，于是都引用了假链接。
- 已在本地完成修复（新增幂等迁移 `003_disable_fixture.sql`：禁用该源 + 删除其 3 条入库条目，快照表经外键级联清理）。**码道的任务是确认迁移在所有环境生效，并按清单复验。**

---

## 1. 你允许操作的范围（严格遵守）

| 允许 | 禁止 |
| --- | --- |
| 查看/确认 `server/db/migrations/003_disable_fixture.sql` | 修改 `001_init.sql`、`002_live_sources.sql` 等历史迁移 |
| 触发服务重启使迁移自动应用 | 修改 `server/src/**`、`server/tests/**`、`web/src/**` |
| 用只读 SQL 查询核验状态 | 删除 `server/fixtures/`、`FixtureFetcher`、任何 Fixture 代码或测试文件 |
| 发一封测试邮件做端到端验证 | 修改 `.env` 中的任何SMTP/数据库凭据 |
| 如实记录终端输出 | 执行 `git commit`、`git push` |

> Fixture 的代码、测试、样本文件**全部保留**——门禁里有 `fingerprint.test.ts`、`snapshot-diff.test.ts`、`api.test.ts`、`p02-api.test.ts`、`p03-api.test.ts` 依赖 `LOCAL_FIXTURE_DEMO`。删除它们会导致 84 个测试大面积失败。

---

## 2. 操作步骤

### 步骤 1：确认迁移文件存在

```powershell
Get-Content "server/db/migrations/003_disable_fixture.sql"
```

应看到两条语句：`UPDATE pulse_source SET enabled = FALSE ... WHERE code = 'LOCAL_FIXTURE_DEMO'` 和 `DELETE FROM pulse_item WHERE source_id IN (...)`。

### 步骤 2：让迁移生效

迁移由服务启动时自动执行（`schema_migrations` 表记录已应用文件，幂等）。**重启正在运行的服务**：

```powershell
# 若用 3100 端口验证实例（推荐，避免干扰 3000 上的旧进程）
cd "D:\VScode Project\ICT\huawei-pulse"
PORT=3100 MAAS_PROVIDER_TYPE=NONE node server/dist/index.js
```

若 `server/dist` 不是最新构建，先执行 `npm run build --workspace @huaweipulse/server`。

启动日志应出现：`[migration] applied 003_disable_fixture.sql`（首次），或若已应用则跳过（`schema_migrations` 中已有记录）。

### 步骤 3：核验数据库状态（只读 SQL）

可写一个临时脚本放在项目根目录（用 `pg` 依赖），读取 `.env` 的 `DATABASE_URL` 后执行：

```sql
SELECT code, enabled FROM pulse_source WHERE code = 'LOCAL_FIXTURE_DEMO';
-- 期望：enabled = false

SELECT COUNT(*) AS n
FROM pulse_item i JOIN pulse_source s ON i.source_id = s.id
WHERE s.code = 'LOCAL_FIXTURE_DEMO';
-- 期望：n = 0

SELECT filename FROM schema_migrations ORDER BY filename;
-- 期望包含：003_disable_fixture.sql

SELECT COUNT(*) AS n FROM pulse_item;
-- 期望：28（真实公告，迁移前为 31）
```

### 步骤 4：核验 API 状态

```powershell
curl -s http://127.0.0.1:3100/api/v1/sources | ConvertFrom-Json | Select-Object -ExpandProperty data
```

判据：`LOCAL_FIXTURE_DEMO` 的 `enabled = false`、`lastStatus = null`；另两个 `PORTAL_JSON` 源 `enabled = true`。

```powershell
curl -s "http://127.0.0.1:3100/api/v1/items?page=1&pageSize=3"
```

判据：前 3 条 `url` 均为 `https://www.huaweicloud.com/notice/20*.html` 形式，**不得出现 `fixture-`**。

### 步骤 5：端到端发信验证

```powershell
# 用已有测试订阅 id=1（若环境不同，先 GET /api/v1/subscriptions 取 id）
curl -s -X POST http://127.0.0.1:3100/api/v1/deliveries/test `
  -H "Content-Type: application/json" -d '{"subscriptionId":"1"}'
```

判据：返回 `code=0`、`data.status=SENT`、`data.deliveryMode=SMTP`，`data.itemIds` 不含已删除的 29/30/31。

取投递日志的 `htmlPreview`，正则提取所有 `<a href="...">`，逐条 `curl -o NUL -w "%{http_code}"` 验证：

- **全部链接必须是 `https://www.huaweicloud.com/notice/20*.html` 形式**；
- **抽样 3 条实测 HTTP 200**（网络抖动时重试一次再判定）。

### 步骤 6：跑门禁

```powershell
powershell -ExecutionPolicy Bypass -File scripts/presubmit.ps1
```

期望：`ALL GATES PASSED`、`EXIT_CODE=0`、`Tests 84 passed (84)`。若失败，如实贴出失败项，不要改测试来迁就。

---

## 3. 验收清单

- [ ] 003 迁移已在 `schema_migrations` 中
- [ ] `LOCAL_FIXTURE_DEMO.enabled = false`
- [ ] Fixture 入库条目数 = 0，总条目数 = 28
- [ ] `/api/v1/sources` 中 Fixture 源禁用、真实源启用
- [ ] `/api/v1/items` 前 3 条无 `fixture-` 链接
- [ ] 新测试邮件 `status=SENT`，链接全部真实、抽样 HTTP 200
- [ ] presubmit 七项门禁全绿，84 测试通过
- [ ] 未改业务代码、未删 Fixture 文件、未 commit、凭据未泄漏

---

## 4. 回滚说明（如确需恢复离线演示）

Fixture 代码与样本完整保留，恢复只需两步：

```sql
UPDATE pulse_source SET enabled = TRUE WHERE code = 'LOCAL_FIXTURE_DEMO';
```

然后触发一次 `POST /api/v1/items/collect`。注意：恢复后邮件/问答可能再次引用 404 假链接，**仅限断网演示场景临时启用**，演示结束请再次禁用。

---

## 5. 已知环境注意事项

- `verify-cloud-deps.ps1` 在含 `HTTPS_PROXY`/`https_proxy` 大小写重复变量的环境下，`Start-Process` 会报"字典中已添加关键字"导致脚本自身退出码 1。这不是本次改动引入的；本次验收以 `presubmit.ps1` 与上述 API/SQL 判据为准。
- 3000 端口进程为旧实例（修复前构建），要复验需用 3100 端口的新构建实例；两者不要混用判据。
- 迁移 `003` 使用 `DELETE FROM pulse_item ... ON DELETE CASCADE` 清理快照，属幂等操作，重复执行安全。
