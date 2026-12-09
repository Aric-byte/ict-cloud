# HuaweiPulse Agent — 研发过程与缺陷收敛证据

> 用途：记录本赛题从交付、复核到缺陷收敛的真实过程，供答辩与归档使用。
> 证据口径：全部为真实终端 / API / 数据库输出摘录；涉及凭据一律脱敏或省略；未执行的操作如实标注。
> 最近更新：2026-12-07。

---

## 1. 交付阶段流水

| 阶段 | 内容 | 门禁证据 | 状态 |
| --- | --- | --- | --- |
| P-01 | 工程骨架、PostgreSQL 幂等迁移 001、合规采集、SHA-256 指纹与语义 Diff | `presubmit.ps1` 全绿 | 已交付 |
| P-02 | DCS Redis 适配器 + 有界内存降级、MaaS + LOCAL_RULE 兜底、`/ask`、离线评测基线 | 单测 + `evaluation-baseline-offline.md` | 已交付 |
| P-03 | 订阅画像匹配、XSS 安全 HTML 简报、SMTP / DRY_RUN 双模式、投递审计、node-cron | 单测 + 邮件预览 | 已交付 |
| P-04 | React 18 + Vite 5 四视图看板、单端口托管、内置 Skill、容器化预置 | Web Typecheck / Lint / Build 全绿 | 已交付 |
| P-05 | 云资源真实联调（RDS / MaaS / SMTP） | 见本文第 3 节真实输出 | 已交付（Redis 按设计禁用） |
| P-06 | auto-deploy 一键上云 ECS + 公网冒烟 | 无 | **未执行**（待 AK/SK 与代金券） |

> 说明：RDS 当前为阿里云（本地联调），赛题正式材料建议改用华为云 RDS 或将华为云 MaaS 主线讲透。

---

## 2. 门禁门禁命令与真实摘要

统一门禁脚本：`powershell -ExecutionPolicy Bypass -File scripts/presubmit.ps1`

多次真实执行（最近一次 2026-12-07）：

```text
===== Secrets Guard =====
未发现明文凭据、私钥或真实连接串。
PASSED: Secrets Guard
PASSED: Server Typecheck
PASSED: Server Lint
Test Files  16 passed (16)
Tests       89 passed (89)
PASSED: Server Tests
PASSED: Web Typecheck
PASSED: Web Lint
PASSED: Web Build
ALL GATES PASSED
EXIT_CODE=0
```

> 测试数从 84 → 89：本轮新增 `scheduler.test.ts` 5 例（调度状态、手动触发、错误脱敏、busy 互斥、两个 HTTP 端点）。

---

## 3. P-05 云联调真实输出

### 3.1 健康状态（3100 常驻实例）

```text
status = ok
database = { driver: POSTGRES, connected: True, note: 'PostgreSQL 已连接' }
redis    = { enabled: False, mode: DISABLED, bound: 5000 }
maas     = { providerType: MAAS, mode: MAAS }
mail     = { enabled: True, mode: SMTP }
```

### 3.2 真实采集与持久化

```text
inserted=31 duplicates=12 changed=0   （首次，含 3 条 Fixture）
源状态：HUAWEI_CLOUD_PRODUCT_NEWS OK fetched=20
        HUAWEI_DEVELOPER_BLOG_RSS    OK fetched=20
        LOCAL_FIXTURE_DEMO           OK fetched=3
```

### 3.3 MaaS 真实推理

```text
POST /api/v1/ask -> code=0 generationMode=MAAS citations=2
answer 引用了 2026-10/11 两条 HIGH 级模型下线通知并给出迁移建议
```

A/B 评测（2026-12-07 复验）：

```text
[maas-eval] provider=MAAS success=12/12 fallback=0 impact=12/12 stacks=12/12 xss=2/2 avg=6858.0ms p50=4159.7ms p95=24019.9ms
EXIT_CODE=0
```

### 3.4 真实 SMTP 发信

```text
POST /api/v1/deliveries/test {subscriptionId:'1'}
-> code=0 status=SENT deliveryMode=SMTP errorMessage=None
subject=[HuaweiPulse][测试][1 HIGH] 华为云生态动态简报 2026-12-07
```

收件箱是否收到：需人工截图留证（截图前确认无授权码暴露）。

---

## 4. 缺陷收敛记录

### 缺陷 1：默认采集源失效，无法获取最新动态

- **现象**：`/api/v1/items/collect` 只能拿到 Fixture 的 3 条重复数据。
- **根因**：默认源 `https://www.huaweicloud.com/notice/` 返回 404；`https://developer.huaweicloud.com/` 是 SPA 骨架，RSS 解析不到条目。
- **定位**：实测官网公告页通过公开 JSON 接口 `portal.huaweicloud.com/rest/portalobjectservice/v1/action/execute` 加载真实数据，无需登录或 Cookie（注意返回 `status` 实际是字符串 `"SUCCESS"`，不是 `true`）。
- **修复**：新增 `server/src/infra/portal-json-fetcher.ts`（`PORTAL_JSON` 类型，官方域名白名单 + 10s 超时 + 条目上限 + 可注入 fetch）；幂等迁移 `002_live_sources.sql` 替换两个失效源。
- **验证**：首轮入库 28 条真实官方公告，最新为 2026-12-04；次轮 43 条全部去重，源状态 OK。

### 缺陷 2：PostgreSQL 连不上，降级为内存仓储

- **现象**：`/health` 为 `driver=MEMORY`，启动日志 `[db] PostgreSQL 不可用，自动降级为有界内存仓储`。
- **根因**：`DATABASE_URL` 一直是模板占位符，且目标库 `huaweipulse` 未创建（认证已通过，报 `database "huaweipulse" does not exist`）。
- **修复**：本地 `.env` 填入真实连接串；只读探测确认账号有建库权限且现有库无 `huaweipulse`（`cloudlab` 属其他项目，未触碰）；创建库并重启自动执行迁移。
- **验证**：`/health` 变 `driver=POSTGRES connected=true`，28 条动态持久化落库。

### 缺陷 3：邮件简报里 3 个"原文"链接是 404 假地址

- **现象**：测试邮件 3 个链接均为 `https://www.huaweicloud.com/notice/fixture-*`，实测 HTTP 404；真实公告链接 200。
- **根因链**：`LOCAL_FIXTURE_DEMO` 默认 `enabled=true` → 每次 collect 写入 3 条假数据 → `listItems ORDER BY created_at DESC` 使其排最前 → `sendTest` 取 `recentItems()` 前 3 条命中假数据。**不是排序 bug，是演示数据混入真实链路**。
- **修复**：新增幂等迁移 `003_disable_fixture.sql`：`UPDATE pulse_source SET enabled=false` + `DELETE FROM pulse_item WHERE source_id IN (...)`（快照经外键 `ON DELETE CASCADE` 清理）。刻意**不改** `default-sources.ts`，因测试用 MemoryRepository 播种默认源，改了会挂门禁；生产 PG 源由迁移播种，改迁移即可两全。Fixture 代码 / 测试 / 样本全部保留以便断网救场。
- **验证**：迁移后 Fixture 源禁用、入库 0 条、总条目 28；新邮件 log 4/5/6 `itemIds` 不含 29/30/31，链接 0 条 fixture，抽样 HTTP 200。

### 缺陷 4：定时调度只有配置、没有运行时接口

- **现象**：`CRON_ENABLED=false`，routes 层无 cron 手动触发 / 状态查询接口；`createCronScheduler` 仅暴露 `isActive()`。
- **修复**：按四层架构补齐——`domain/types.ts` 加 `SchedulerStatus` / `SchedulerRunResult` / `SchedulerTickResult` 纯类型，`domain/ports.ts` 加 `SchedulerPort`；`infra/cron-scheduler.ts` 的 `CronScheduler` 增加 `status()` / `trigger()`（Noop 实现也支持手动触发，busy 互斥与统计口径统一）；新增 `services/scheduler-service.ts` 与 `routes/scheduler-router.ts`；`app.ts` / `index.ts` / 测试 harness 完成装配。
- **新增接口**：`GET /api/v1/scheduler`（状态）、`POST /api/v1/scheduler/run`（手动跑一轮采集→推送）。
- **验证**：`scheduler.test.ts` 5 例覆盖状态、手动触发、错误脱敏、busy 互斥、两个 HTTP 端点；全量 89/89 通过。

### 缺陷 5：日志脱敏漏掉 `MAIL_PASS=` 形式的行内凭据

- **现象**：新增调度测试时发现抛错信息 `MAIL_PASS=<test-secret>` 形式的行内凭据未被脱敏（示例值已用占位符）。
- **根因**：`domain/redact.ts` 的 `ASSIGNMENT_SECRET` 仅匹配 `password|api_key|secret|token`，未覆盖 `MAIL_PASS` / `PASS` / `pwd` / `access_key` 等键名。
- **修复**：扩展正则覆盖常见凭据键名及前缀（`MAIL_` / `HW_` 等），脱敏后保留键名仅替换值。
- **验证**：错误结果中不再出现明文值，日志与测试断言均脱敏通过。

---

## 5. 环境兼容提示（非项目缺陷）

- `scripts/verify-cloud-deps.ps1` 在当前 shell 用 `Start-Process` 启动服务时，因 `HTTPS_PROXY` / `https_proxy` 大小写重复变量报"字典中已添加关键字"，脚本自身退出 1。码道环境无此冲突。修复方向：启动前清理重复环境变量，或改用 `& node dist/index.js` 直接启动。
- 3000 端口曾残留旧实例（修复前构建），验证一律使用独立端口（3100 / 3101 / 3112），避免混用。

---

## 6. 规范遵循

- 先读后写：每轮修改前阅读 `AGENTS.md` 与 `docs/codearts-handoff-guide.md`。
- 严禁伪造：所有结果均为真实终端 / API / 数据库输出；无法执行项如实标注 `BLOCKED` / `未执行`。
- 凭据零泄漏：凭据仅写入本地 `.env`，文档与日志一律脱敏。
- 门禁必跑：每轮编码后执行 `presubmit.ps1`，确认全绿。
- 暂不提交：按规范等待人工确认后再执行 `git commit`。
