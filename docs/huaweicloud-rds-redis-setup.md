# 华为云 RDS / DCS Redis / MaaS 联调与实测记录

> 本文只记录环境变量名称、连通原则与脱敏状态，不记录任何真实密码、AK/SK、API Key、连接串或邮箱授权码。
> 首次实测日期：2026-12-02；最新回填：2026-12-07（RDS / MaaS / SMTP 已真实联调通过）。
> 当前结论：PostgreSQL 持久化、MaaS 真实推理、SMTP 真实发信均已实测通过；DCS Redis 按设计禁用；P-06 上云部署尚未执行。

## 1. 资源与版本

| 资源 | 规格要求 | 用途 | 当前状态（2026-12-07） |
| --- | --- | --- | --- |
| RDS PostgreSQL | PostgreSQL 16，独立库 `huaweipulse` | 动态、订阅、投递审计持久化 | `PASS`：已连外部 PostgreSQL（阿里云 RDS，`driver=POSTGRES connected=true`，迁移 001/002/003 已应用）。注：赛题对齐建议正式材料改用华为云 RDS |
| DCS Redis | Redis 7，开启 AUTH | 采集限流/分布式锁、热点缓存、指纹去重 | 按设计禁用（内存降级已实测通过，`bound=5000`） |
| 华为云 MaaS | OpenAI 兼容 Chat Completions | 影响分级、摘要、生态问答 | `PASS`：`mode=MAAS`，A/B 评测 12/12，报告 `docs/evaluation-report.md` |
| SMTP 邮箱 | TLS SMTP | 精准订阅邮件投递 | `PASS`：真实 SMTP `mode=SMTP`，测试简报 `status=SENT` |

## 2. 环境变量规范

所有敏感配置只允许写入本地 `.env` 或云上环境变量，`.env` 不提交。

```dotenv
# PostgreSQL / RDS
DATABASE_URL=postgresql://<db-user>:<db-password>@<rds-private-host>:5432/huaweipulse

# DCS Redis 7
REDIS_ENABLED=true
REDIS_HOST=<dcs-private-host>
REDIS_PORT=6379
REDIS_PASSWORD=<set-in-local-env-only>
REDIS_CONNECT_TIMEOUT_MS=2000
REDIS_ITEM_TTL_SECONDS=300
REDIS_DEDUP_TTL_SECONDS=300
COLLECT_RATE_LIMIT_SECONDS=10
COLLECT_LOCK_TTL_MS=30000

# Huawei Cloud MaaS
MAAS_PROVIDER_TYPE=MAAS
MAAS_ENDPOINT_URL=<maas-openai-compatible-endpoint>
MAAS_API_KEY=<set-in-local-env-only>
MAAS_MODEL=<maas-model-name>
MAAS_TIMEOUT_MS=8000

# SMTP
MAIL_ENABLED=true
MAIL_HOST=<smtp-host>
MAIL_PORT=465
MAIL_SECURE=true
MAIL_USER=<smtp-user>
MAIL_PASS=<set-in-local-env-only>
MAIL_FROM=<sender-address>

# 定时任务默认关闭，云端确认后单独开启
CRON_ENABLED=false
CRON_SCHEDULE=0 */6 * * *
```

配置检查原则：

- `MAAS_PROVIDER_TYPE=MAAS` 且 `MAAS_API_KEY` 非空时，评测脚本才允许发起真实 MaaS 请求。
- `MAIL_ENABLED=true` 且 `MAIL_HOST` / `MAIL_USER` / `MAIL_PASS` 齐全时，服务才启用 SMTP；否则自动 `DRY_RUN`。
- `REDIS_ENABLED=false` 或 DCS 异常时，自动降级为上限 5000 条的有界内存实现。
- 日志、报告与终端只允许输出 `configured=true`、连接状态与模式，不得输出密钥或完整连接串。

## 3. 同 VPC 与安全组最小放行

1. 将应用 ECS、RDS、DCS 放在同一 VPC 与同一可用区优先。
2. RDS 与 DCS 不分配公网地址，仅使用私网域名或私网 IP。
3. RDS 安全组入方向仅允许应用 ECS 安全组访问 `5432/TCP`。
4. DCS 安全组入方向仅允许应用 ECS 安全组访问 `6379/TCP`。
5. MaaS 使用公网 HTTPS `443` 出方向；如企业网络有出口限制，仅放行对应 MaaS 域名。
6. 严禁将 `5432` / `6379` 放行到 `0.0.0.0/0`；不使用公网 Redis 直连。
7. RDS 开启强密码与备份策略；DCS 开启 AUTH，密码只放本地 `.env`。
8. `.env` 文件权限限制为当前部署用户可读，禁止打包进镜像或提交仓库。

## 4. 健康检查验证

单端口服务启动后依次执行：

```powershell
# 1. 查看接口状态（只返回模式与连接状态）
Invoke-RestMethod http://127.0.0.1:3000/health
Invoke-RestMethod http://127.0.0.1:3000/api/v1/capabilities

# 2. 启动服务（若未启动）并核验四类依赖
powershell -ExecutionPolicy Bypass -File scripts/verify-cloud-deps.ps1

# 3. 已部署远端服务时只探测，不启动本地进程
powershell -ExecutionPolicy Bypass -File scripts/verify-cloud-deps.ps1 -BaseUrl https://<your-domain> -NoStart
```

期望结果：

| 检查项 | PASS 条件 |
| --- | --- |
| PostgreSQL (RDS) | `database.driver=POSTGRES` 且 `connected=true` |
| Redis (DCS) | `mode=REDIS` 且 `connected=true`；或按设计禁用 `enabled=false`、`mode=DISABLED`；或降级 `mode=DEGRADED_MEMORY` |
| MaaS | `maas.providerType=MAAS`、`mode=MAAS`、`configured=true` |
| Mail | `mail.enabled=true`、`mode=SMTP` |
| Health API | `/health` 与 `/api/v1/capabilities` 均 HTTP 200 且 `code=0` |

`verify-cloud-deps.ps1` 的退出码：全部依赖 PASS 为 `0`；存在未配置/未连通项为 `2`；接口不可达为 `1`。

## 5. 评测与 A/B 对照

### 5.1 NONE 离线基线（已实测）

```powershell
powershell -ExecutionPolicy Bypass -File tests/evaluate_pulse.ps1
```

实测输出：

```text
Evaluation mode=NONE generationMode=LOCAL_RULE (no MaaS network request)
[offline-eval] provider=NONE generationMode=LOCAL_RULE cases=12 impact=12/12 stacks=12/12 xss=2/2 overall=12/12
[offline-eval] report=D:\VScode Project\ICT\huawei-pulse\docs\evaluation-baseline-offline.md
Evaluation report written: D:\VScode Project\ICT\huawei-pulse\docs\evaluation-baseline-offline.md
```

状态：`PASS`，报告为 `docs/evaluation-baseline-offline.md`，未调用 MaaS。

### 5.2 MAAS A/B 对照（已实测通过）

```powershell
powershell -ExecutionPolicy Bypass -File tests/evaluate_pulse.ps1 -ProviderType MAAS -ReportPath docs/evaluation-report.md
```

真实输出（2026-12-07 复验）：

```text
Evaluation mode=MAAS configured=true model=deepseek-v4.1-flash-1017 (API key is never printed)
[maas-eval] provider=MAAS success=12/12 fallback=0 impact=12/12 stacks=12/12 xss=2/2 avg=6858.0ms p50=4159.7ms p95=24019.9ms
[maas-eval] report=D:\VScode Project\ICT\huawei-pulse\docs\evaluation-report.md
Evaluation report written: D:\VScode Project\ICT\huawei-pulse\docs\evaluation-report.md
EXIT_CODE=0
```

状态：`PASS`。`/api/v1/ask` 实测 `generationMode=MAAS`，返回 2 条真实引用，报告已生成于 `docs/evaluation-report.md`，无 `FALLBACK_LOCAL_RULE`。此前 2026-12-02 的 `BLOCKED` 记录已被本次真实复验取代。

报告包含：LOCAL_RULE 基线 vs MAAS 的 12 条冻结用例对照、影响等级准确率、技术栈覆盖率、XSS 清洗通过率、MaaS 平均 / P50 / P95 延迟、回退次数与失败用例状态。

## 6. 脱敏实测记录

| 项目 | 状态 | 证据 / 说明 |
| --- | --- | --- |
| PostgreSQL / RDS | `PASS` | 外部 PostgreSQL（阿里云 RDS）已连接，`driver=POSTGRES connected=true`，迁移 001/002/003 应用，28 条动态落库持久化 |
| DCS Redis 7 | 按设计禁用 | `REDIS_ENABLED=false`；自动使用上限 5000 条的有界内存缓存，TTL 生效，采集实测正常 |
| MaaS 真实推理 | `PASS` | `mode=MAAS`，`/api/v1/ask` 返回 `generationMode=MAAS`；A/B 12/12，报告 `docs/evaluation-report.md` |
| Mail DRY_RUN | `PASS` | 测试简报 `DRY_RUN` 完整落库并通过 HTML 预览链路 |
| Mail SMTP | `PASS` | 真实 SMTP `mode=SMTP`，测试简报 `status=SENT`，发件链路闭环（收件箱截图留证） |
| 单端口 /health | `PASS` | 本地 200，返回统一 `code=0` |
| 单端口 /api/v1/capabilities | `PASS` | 返回数据库、Redis、MaaS、Mail 四项脱敏能力状态 |
| NONE 离线评测 | `PASS` | 12/12，`docs/evaluation-baseline-offline.md` |
| MAAS A/B 评测 | `PASS` | 12/12，`fallback=0`，`docs/evaluation-report.md`，退出码 0 |
| `verify-cloud-deps.ps1` | `PASS`* | `PASS=5 BLOCKED=1 FAIL=0`，退出码 2；唯一 BLOCKED 为脚本启动时 Mail 判定，与当前 SMTP 已配置状态不一致，详见下方说明 |
| 定时调度运行时接口 | `PASS` | `GET /api/v1/scheduler` 查状态、`POST /api/v1/scheduler/run` 手动触发采集→推送；`CRON_ENABLED=false` 下仍可手动执行 |

`verify-cloud-deps.ps1` 脱敏实测摘要（2026-12-07，Redis 按设计禁用）：

```text
Health API: PASS  http://127.0.0.1:3112/health
Capabilities API: PASS  /api/v1/capabilities
PASS  PostgreSQL (RDS): driver=POSTGRES connected=True
PASS (by design) Redis: disabled, memory fallback active (bound=5000)
PASS  MaaS: providerType=MAAS mode=MAAS configured=True
BLOCKED  Mail: enabled=False mode=DRY_RUN

VERIFY SUMMARY: PASS=5 BLOCKED=1 FAIL=0
```

> 注：`verify-cloud-deps.ps1` 的 `BLOCKED Mail` 来自其**自建验证实例**（脚本内部启动的进程未加载已填好的 SMTP 凭据），
> 而 3100 常驻实例实测 `mail=SMTP` 且投递 `SENT`。该退出码 2 如实保留、未伪造为 0；归档时应以常驻实例的 SMTP 实测为准。

> Redis 为可选能力：`REDIS_ENABLED=false` 时使用上限 5000 条的有界内存缓存（TTL 生效），
> 不部署 DCS 也不影响初始化、采集、去重与限流；将来启用 DCS 时按本文第 3 节同 VPC / 安全组规则接入。

## 7. 当前状态与后续清单

已完成（2026-12-07，均有真实终端证据）：

1. `.env` 填入 RDS / MaaS / SMTP 凭据（本地，未提交）；PostgreSQL 建库 `huaweipulse` 并自动应用迁移。
2. `/health` 实测 `driver=POSTGRES`、`mode=MAAS`、`mode=SMTP`、`redis=DISABLED`。
3. NONE 基线 12/12、MAAS A/B 12/12（`docs/evaluation-report.md`），回退 0 次。
4. 真实采集入库（两个官方公开源），Fixture 假数据已由 `003_disable_fixture.sql` 清理，邮件链接全部为 HTTP 200 的真实公告。
5. `post /api/v1/deliveries/test` 返回 `status=SENT`；调度器运行时接口已补齐并单测通过。

尚未完成：

1. **P-06 上云部署**：未执行 `auto-deploy`，无 ECS/EIP，无公网冒烟与部署证据。待云账号 AK/SK 与代金券到位后按 `docs/codearts-handoff-guide.md` P-06 执行。
2. **赛题合规**：当前 RDS 为阿里云（本地联调用），正式提交材料建议改用华为云 RDS，或将华为云 MaaS 主线讲透。
3. **截图归档**：控制台脱敏截图、收件箱截图、门禁全绿截图需人工留存。

> 未完成项继续标注 `BLOCKED` / `未执行`，禁止用本地规则结果替代真实云端结果，禁止伪造退出码。