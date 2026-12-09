# HuaweiPulse Agent — 补充交接：真实邮箱连接测试 + Redis 去除

> **执行方**：华为云码道（CodeArts 代码智能体）
> **前置阅读**：`AGENTS.md`、`docs/codearts-handoff-guide.md`、本文档
> **工作区边界**：仅 `d:\VScode Project\ICT\huawei-pulse`，严禁触碰 `../cloudlab-copilot/` 等上层目录
> **当前基准时间**：2026-12-07
> **交付约定**：每次只执行一个任务（先 A 后 B），完成后贴真实终端输出 + 变更清单，**等待人工确认后再 git commit**，不擅自提交。

---

## 0. 当前状态（已实测，不要重复排查）

| 能力 | 当前状态 | 证据 |
| --- | --- | --- |
| PostgreSQL | ✅ **已连上**阿里云 RDS（不是华为云 RDS），库 `huaweipulse` 已建，迁移 `001` + `002` 已应用 | `/health` = `driver=POSTGRES, connected=true` |
| 采集源 | ✅ 两个官方公开 JSON 源（`PORTAL_JSON`）工作正常 | 真实 collect 入库 31 条、去重 12 条、3 源均 OK |
| Redis | ⚠️ 未使用，`REDIS_ENABLED=false`，自动走有界内存降级 | `/health` = `redis.enabled=false, mode=DISABLED` |
| 邮箱 | ⚠️ 未配置 SMTP，`MAIL_ENABLED=false`，走 `DRY_RUN` HTML 预览 | `/health` = `mail.enabled=false, mode=DRY_RUN` |
| MaaS | ⚠️ 当前验证实例用 `MAAS_PROVIDER_TYPE=NONE`（避免费用）；12-02 真实 A/B 评测已通过 | `docs/evaluation-report.md`，12/12 |

**注意**：3100 端口跑的是最新构建验证实例（我启动的）；3000 端口是更早的旧进程。**码道执行本交接时请统一使用 3000 端口**，先确认 3000 进程已加载最新代码（必要时重启），不要动 3100 实例。

**红线**：`.env` 里的数据库密码、SMTP 授权码、AK/SK、`MAAS_API_KEY` 严禁写入任何源码、文档、测试、截图或终端回显。`scripts/presubmit.ps1` 的 Secrets Guard 会扫描 `.md` 文件，文档里只能用 `<占位符>` 写法。

---

## 任务 A：真实邮箱连接测试（SMTP）

**目标**：把邮箱从 `DRY_RUN` 切到真实 `SMTP`，发出一封测试简报并确认收件箱收到，全程脱敏留证。

### A-1 可复制给码道的指令

```text
请先只读阅读 AGENTS.md、docs/codearts-handoff-guide.md、docs/handoff-mail-and-redis-removal.md，
不要跳过只读分析，也不要修改任何代码。当前任务：真实 SMTP 邮箱连接测试（零代码改动）。
工作区仅限 d:\VScode Project\ICT\huawei-pulse。

步骤：
1. 请人工提供 SMTP 授权码（只写入本地 .env，禁止回显、禁止写入任何文件/文档/日志）。
   常用配置示例（以 QQ 邮箱为例，具体以用户实际邮箱为准）：
     MAIL_ENABLED=true
     MAIL_HOST=smtp.qq.com
     MAIL_PORT=465
     MAIL_SECURE=true
     MAIL_USER=<发件邮箱>
     MAIL_PASS=<授权码，仅本地 .env>
     MAIL_FROM=<发件邮箱>
2. 重启后端服务（默认 3000 端口），核验 GET /health 中 mail.enabled=true 且 mode=SMTP。
3. 若还没有订阅邮箱，先 POST /api/v1/subscriptions 创建一条：
   {"subscriberName":"本地测试","email":"<收件邮箱>","techStacks":["RDS","ModelArts"],
    "minImpactLevel":"INFO","digestFrequency":"IMMEDIATE","active":true}
   记录返回的订阅 id。
4. 触发测试简报：POST /api/v1/deliveries/test
   {"subscriptionId":<上一步的 id>}
   检查响应 data.status 为 SENT（不是 DRY_RUN / FAILED）。
5. 如 status=FAILED，查看 data.errorMessage（已脱敏）定位原因，常见为授权码错误、
   端口/secure 不匹配、或使用登录密码而非授权码；修正 .env 后重试。
6. 请人工确认收件箱是否收到邮件，截图留存（截图前确认无授权码、无完整邮件头中的敏感信息）。
7. 可选再跑一次 POST /api/v1/deliveries/dispatch 验证精准投递闭环。
8. 输出变更清单、真实终端输出、收件箱确认结果后暂停，不要执行 git commit。
```

### A-2 关键 API 与预期

| 接口 | 用途 | 成功判据 |
| --- | --- | --- |
| `GET /health` | 查看 mail 模式 | `mail.enabled=true, mode=SMTP` |
| `POST /api/v1/subscriptions` | 建测试订阅 | `code=0`，返回订阅 id |
| `POST /api/v1/deliveries/test` `{subscriptionId}` | 发一封测试简报 | `data.status=SENT` |
| `POST /api/v1/deliveries/dispatch` | 按画像精准推送 | `data.delivered>=1`，`data.sent>=1` |
| `GET /api/v1/deliveries` | 投递审计 | 新记录 `deliveryMode=SMTP, status=SENT` |

`A-2` 注意：若 `.env` MAIL_* 缺任一项，`server/src/config.ts` 会把 `mailEnabled` 置 false 并自动回退 `DryRunMailer`（`server/src/infra/mailer.ts` 的 `createMailer`），**不会尝试真实发信**，也不会返回 500。这是设计行为，不要误判为 bug。

### A-3 验收清单

- [ ] `.env` 中 SMTP 凭据只由人工填写，全程未回显、未入库、未进文档
- [ ] `/health` 的 `mail.mode=SMTP`
- [ ] `POST /deliveries/test` 返回 `status=SENT`
- [ ] 收件箱实际收到邮件，截图已脱敏
- [ ] `git status` 无 `.env` 变更（`.env` 已在 `.gitignore`）
- [ ] 输出真实终端输出后暂停，未 commit

---

## 任务 B：Redis 去除（代码保留，配置禁用）

**目标**：保留 Redis 适配器代码与单测（删了门禁会挂），只在配置层与校验脚本层把 Redis 从"必选依赖"降级为"可选能力"，让 `verify-cloud-deps.ps1` 在 `REDIS_ENABLED=false` 时退出码为 0。

**背景**：项目原生支持 `REDIS_ENABLED=false` → `MemoryPulseCache(DISABLED)`（`server/src/index.ts:118-121`），有界上限 5000 条，去重/限流/锁都有内存实现，已实测采集 31 条全部正常。**无需改动 `server/src/` 下任何运行时代码**。

### B-1 可复制给码道的指令

```text
请先只读阅读 AGENTS.md、docs/handoff-mail-and-redis-removal.md 与相关脚本，
不要跳过只读分析。当前任务：把 Redis 从必选依赖改为可选能力（不改 server/src 运行时代码）。
工作区仅限 d:\VScode Project\ICT\huawei-pulse。

1. 修改 scripts/verify-cloud-deps.ps1 第 116-120 行附近：
   原逻辑把 Redis 的 PASS 硬编码为 enabled=true && mode=REDIS && connected=true。
   改为：当 redis.enabled=false 且 redis.mode=DISABLED 时，判定为 PASS（合规禁用状态），
   输出形如 "PASS (by design) Redis: disabled, memory fallback active"。
   REDIS 异常降级（mode=DEGRADED_MEMORY）也算 PASS，但不输出凭据。
   同步调整第 137-145 行的汇总：如果四项依赖中 Redis 属于设计禁用，BLOCKED 计数不应把它计入。
2. 修改 .env.example：
   在 Redis 段顶部加一行注释，说明 REDIS_ENABLED=false 是项目的设计选项，
   此时自动使用有界内存缓存（上限 5000 条，TTL 生效），无需部署 DCS。
   REDIS_* 相关键保留不删（兼容将来上云或多实例扩展），只加注释。
3. 修改 docs/huaweicloud-rds-redis-setup.md：
   将 DCS Redis 的 "BLOCKED（未配置）" 改为"按设计禁用（内存降级已实测通过）"，
   第 6 节脱敏表中 Redis 行同步更新；保留安全组/同 VPC 的配置说明作为将来启用时的参考。
4. 严禁删除以下文件（删除会导致测试与门禁失败）：
     server/src/infra/redis-cache.ts
     server/src/infra/memory-cache.ts
     server/src/domain/cache-keys.ts
     server/tests/cache.test.ts（16 例，含 Redis 命中/降级/内存有界用例）
5. 真实执行 scripts/verify-cloud-deps.ps1，确认：
     - Redis 项显示 PASS（by design）
     - 若 MaaS/SMTP 已按任务 A 配置好，退出码应为 0
     - 若 MaaS 仍为 NONE，则 MaaS 项仍 BLOCKED、退出码 2，需如实标注，不可伪造
6. 真实执行 powershell -ExecutionPolicy Bypass -File scripts/presubmit.ps1，
   确认七项门禁全部 PASSED（Secrets Guard / Server Typecheck / Lint / Tests / Web Typecheck / Lint / Build）。
7. 输出变更清单、真实终端输出后暂停，不要执行 git commit。
```

### B-2 改动范围（严格界限）

| 允许改 | 禁止改 |
| --- | --- |
| `scripts/verify-cloud-deps.ps1`（Redis 判定与汇总） | `server/src/infra/*` 任何运行时代码 |
| `.env.example`（加注释，保留键） | `server/tests/cache.test.ts`（删除会让门禁挂） |
| `docs/huaweicloud-rds-redis-setup.md`（状态口径） | `server/db/migrations/*`（已提交迁移不可改） |

### B-3 验收清单

- [ ] `verify-cloud-deps.ps1` 中 Redis 禁用状态判定为 PASS（by design）
- [ ] `verify-cloud-deps.ps1` 退出码：MaaS/SMTP 配齐时为 0；否则如实为 2 并标注 BLOCKED
- [ ] `.env.example` 的 Redis 段有明确注释，键完整保留
- [ ] setup 文档 DCS 状态改为"按设计禁用，内存降级已实测"
- [ ] `presubmit.ps1` 七项全绿，原样贴出终端输出
- [ ] 未 commit

---

## 通用红线（A、B 都适用）

1. **凭据零泄漏**：任何真实密码、授权码、AK/SK、API Key 只进本地 `.env`；文档与截图只写 `<占位符>` 或 `configured=true`。
2. **严禁伪造结果**：门禁、评测、冒烟必须真实执行并贴原始输出；环境缺失就标 `BLOCKED`，不把 `LOCAL_RULE` 冒充 `MAAS`，不把 `DRY_RUN` 冒充 `SENT`。
3. **先读后写**：动手前先读 `AGENTS.md` 与本交接，修改阶段任务不跳步。
4. **不擅自提交**：每阶段完成后输出变更清单 + 真实输出 + 风险，等待人工确认再 commit。

## 完成后建议的归档动作（人工）

- 更新 `docs/architecture-and-dev-plan.md` 的目标目录结构，加入本文档。
- 若任务 A 成功，在 `docs/huaweicloud-rds-redis-setup.md` 第 6 节补一行 `Mail SMTP: SENT（收件箱截图已留证）`。
- 赛事合规提醒：正式提交材料时建议说明"数据库为阿里云 RDS 联调验证，生产方案兼容华为云 RDS"，并突出 MaaS 华为云主线，避免评委质疑"基于华为云产品"的契合度。
