# 创新赛 · 赛题一《作品信息收集表》内容底稿（初赛阶段）

> **使用说明**
> 1. 官方模板为 **Word 文档 `【赛题1-模板1】创新赛-作品信息收集表`**，须从创新赛报名页上方下载；本文件是**内容底稿**，请把下文对应段落粘贴进官方模板的实际栏目，**栏目名称与顺序以官方模板为准**。
> 2. 标注 `【需人工填写】` 的字段不得由他人代填或编造；标注 `【待补证据】` 的项当前**尚未完成**，不得在提交材料中写成已完成。
> 3. 全部技术描述、数字、状态均来自本仓库真实文件与真实执行输出（2026-12-07）。模板中若标注「300 字以内」，请使用本文提供的**精简版**。
> 4. 开发工具口径统一为**华为云码道 CodeArts 代码智能体**（赛题必选），避免产生「仅使用其他 AI 编程工具」的资格风险。

---

## 一、基本信息【需人工填写】

| 字段 | 填写内容 |
| --- | --- |
| 作品名称 | HuaweiPulse Agent — 华为云生态动态智能感知、变更分级与邮箱精准推送平台 |
| 赛区 / 主题 | 【需人工填写：按报名系统显示填写】 |
| 学校 | 【需人工填写：学校全称】 |
| 队名 | 【需人工填写】 |
| 队长姓名 / 手机号 | 【需人工填写】（用于文件命名） |
| 参赛成员（3 人） | 【需人工填写：姓名、专业、班级或年级】 |
| 指导教师（1 人） | 【需人工填写：姓名】 |
| 队伍合照 | 【需人工填写：插入照片；不便拍摄则在该栏备注「暂无队伍合照」】 |

---

## 二、作品介绍

### 2.1 作品描述（精简版，约 150 字，适用于标注「300 字以内」的栏目）

> 华为云产品动态、公告与开发者资讯分散在多个官方页面，开发者难以及时判断某条变更是否影响自己所用的技术栈；官方通知多为全量泛推，关键下线/安全修复容易漏看，无关消息又造成打扰。HuaweiPulse Agent 构建「采集 → 理解 → 分级 → 精准触达」闭环：合规抓取官方公开源，用 SHA-256 正文指纹与语义 Snapshot Diff 去重并识别内容变更；接入华为云 MaaS 自动判定影响等级、打技术栈标签、生成行动建议并支持带引用问答；用户填邮箱并勾选关注技术栈，经本人邮箱确认后，按「即时 / 每日摘要」频率定时推送 HTML 简报。平台提供可视化 Web 门户、调度中心与可安装 Agent Skill，断网或欠费时自动降级为本地规则与 DRY_RUN 邮件预览，保证演示零阻断。

### 2.2 作品描述（展开版，约 290 字，无字数限制时使用）

> 华为云生态的产品动态、公告与开发者资讯分散在多个官方页面，开发者难以及时判断某条变更是否影响自己所用的技术栈；官方消息中心面向运维全量泛推，缺少开发视角整合，既容易漏看关键的下线与安全修复，也容易造成无关打扰。HuaweiPulse Agent 面向这一真实痛点，构建「感知 → 理解 → 分级 → 精准触达」的全链路 AI 创新应用：仅合规抓取华为云官方公开源，先对规范化正文计算 SHA-256 指纹去重，同 URL 内容变化时再生成结构化行级/段落级 Snapshot Diff，只推送真正变化的部分；接入华为云 MaaS 自动判定 `HIGH/MEDIUM/INFO` 影响等级、识别 RDS/DCS/ECS/ModelArts/openGauss/CodeArts 等技术栈标签、生成 2~3 条开发者行动建议，并通过 `/api/v1/ask` 提供带引用出处的自然语言问答。订阅侧只需填写邮箱并勾选关注画像，**必须点击本人邮箱中的确认链接才生效**，从机制上杜绝冒用他人邮箱造成的骚扰；系统按 `IMMEDIATE`（采集后即时）与 `DAILY`（每日 09:00 合并摘要）分流，由 cron 定时驱动，并在调度中心展示运行状态、上次结果与运行次数。平台同时提供可视化 Web 门户、运营后台与可安装 Agent Skill，采用单端口前后端一体托管；MaaS 不可用或邮件未配置时平滑降级为本地确定性规则与 `DRY_RUN` HTML 简报预览，保证离线评审与答辩演示零阻断。

### 2.3 创新点（精简版，约 100 字）

> ① 官方多源合规采集 + 语义 Diff，只推真正变化的部分；② MaaS 影响分级与技术栈画像，把「原文链接」变成「对我有何影响、该做什么」；③ 邮箱本人验证 + 频率分流定时推送，解决冒用邮箱骚扰与通知疲劳；④ Web 门户与可安装 Skill 双形态，配合单端口与 auto-deploy 形成「想法到应用」闭环。

### 2.4 创新点（展开版，逐条对应赛题「创新性 60%」）

| 序号 | 创新点 | 差异化价值 | 对应证据 |
| --- | --- | --- | --- |
| 1 | **语义级变更感知**（SHA-256 指纹 + Snapshot Diff 双层去重） | 传统爬虫按 URL/时间抓全量反复推送；本平台只在正文真正变化时推，并给出「哪里变了」 | `server/src/domain/fingerprint.ts`、迁移 001、28 条真实公告入库与次轮全量去重 |
| 2 | **从「转链接」到「影响分级 + 行动建议」** | 华为云 MaaS 输出影响等级、技术栈标签、2~3 条行动建议；问答返回引用出处 | `docs/evaluation-report.md`：真实 MaaS 12/12、fallback=0、影响等级 12/12、技术栈 12/12 |
| 3 | **订阅者主权与反骚扰机制** | 邮箱本人确认后才可收信（未验证订阅不进入任何推送）；改邮箱自动重置验证；确认链接一次性（重复点击 HTTP 400） | 迁移 `004_subscription_verification.sql`、`domain/subscription.ts`、`docs/competition-readiness.md` 第 5 节 |
| 4 | **频率分流的真定时任务** | `digestFrequency` 真正生效：`IMMEDIATE` 即时推、`DAILY` 每日 09:00 合并摘要；调度中心可查看/手动触发 | `GET/POST /api/v1/scheduler`、`cron-scheduler.ts`、真实验证 `0 9 * * *` runCount=1 |
| 5 | **双形态 + 单端口 + 优雅降级** | 既是面向订阅者的 Web 门户，又是可被智能体安装调用的 Agent Skill；单端口托管兼容 auto-deploy；离线全链路可复现 | `skills/huawei-pulse-watcher/`、`server/src/app.ts`、`Dockerfile`、DRY_RUN 邮件预览 |
| 6 | **安全与合规内建** | 采集仅官方公开源（域名白名单/10s 超时/条目上限）、HTML 全量转义 + URL 协议白名单、`<iframe sandbox srcDoc>`、日志凭据脱敏、凭据零泄漏 | `portal-json-fetcher.ts`、`domain/email.ts`、`domain/redact.ts`、Secrets Guard |

---

## 三、设计思路与技术方案（官方 Q&A 提示的重点评分内容）

**总体架构**：严格四层，依赖方向 `routes → services → domain ← infra`，`domain/` 为 100% 纯函数（禁止任何 I/O 库），保证核心算法可单测、可替换、可移植。

```text
[订阅者门户 / 运营后台 / Agent Skill CLI]  ── HTTP 单端口 :3000 ──> [routes]
  routes      参数校验 + 统一响应 { code, message, data, traceId }
  services    CollectService / DeliveryService / SubscriptionService /
              AskService / SchedulerService（编排，不写 SQL、不拼网络请求）
  domain      指纹与语义 Diff、本地规则分类器、订阅匹配与去重键、
              HTML 邮件渲染与转义、脱敏、端口接口 ports.ts
  infra       公开源 JSON 抓取器 / PostgreSQL Repository / DCS Redis 适配器
              （含有界内存降级）/ MaaS 客户端 / Nodemailer SMTP 与 DRY_RUN /
              node-cron 调度器
```

**数据流**：`定时/手动采集 → 规范化 + SHA-256 去重 → 同 URL 变更生成 Snapshot Diff → MaaS 分级打标（失败降级 LOCAL_RULE）→ 按订阅画像过滤 → 频率分流 → HTML 转义渲染 → SMTP 发信或 DRY_RUN 落库 → 投递审计与沙箱预览`。

**关键设计取舍**：
- **降级优先**：`MAAS_PROVIDER_TYPE=NONE`/MaaS 异常 → 本地确定性规则并显式标记 `generationMode=LOCAL_RULE`；`MAIL_ENABLED=false`/无 SMTP → `DRY_RUN` 完整 HTML 落盘；Redis 关闭或超时 → 有界内存（上限 5000）且接口不返回 500。保证评审、CI 与断网演示零阻断。
- **去重幂等**：所有 SQL 迁移使用 `CREATE TABLE/INDEX IF NOT EXISTS` 并记录 `schema_migrations`；推送按 `buildDeliveryDedupKey` 幂等，避免重复打扰。
- **安全内建**：外部抓取内容一律 HTML 实体转义 + 仅允许 `http/https`；邮件预览用 `<iframe sandbox>`；日志与错误信息经 `redactSecrets` 脱敏；`.env` 与凭据不入库、不入文档。

---

## 四、代码解读（官方 Q&A 提示的重点评分内容）

| 模块 | 位置 | 作用与可复现点 |
| --- | --- | --- |
| 内容指纹与语义 Diff | `server/src/domain/fingerprint.ts`、`diff` 相关纯函数 | 正文规范化后 SHA-256；同 URL 变更生成结构化行级差异，单元测试覆盖去重幂等与变更检测 |
| 订阅可投递判定 | `server/src/domain/subscription.ts` | `isDeliverableSubscription()` = `active && verifiedAt 非空`；`matchesSubscriptionProfile()` 技术栈/等级过滤；`dispatch(frequencies?)` 按 `IMMEDIATE`/`DAILY` 分流；未验证订阅绝不进入推送 |
| 邮件渲染与验证页 | `server/src/domain/email.ts` | 简报 HTML 全量转义 + URL 协议白名单；确认邮件与确认结果页渲染；DRY_RUN 主题与正文可本地复现 |
| 官方公开源采集器 | `server/src/infra/portal-json-fetcher.ts` | 定位华为云公告页实际由公开 JSON 接口加载（返回 `status` 为字符串 `"SUCCESS"` 而非布尔值）；域名白名单 + 10s 超时 + 条目上限 + 可注入 fetch 便于单测 |
| 持久化与迁移 | `server/db/migrations/001~004` | 001 五张表与幂等约束；002 替换失效默认源；003 清理 Fixture 假数据；**004 订阅验证字段**；均为幂等，启动自动执行 |
| 调度器 | `server/src/infra/cron-scheduler.ts` + `services/scheduler-service.ts` + `routes/scheduler-router.ts` | `status()` / `trigger()` 共用 busy 互斥与统计；`CRON_ENABLED=false` 时仍可手动触发；`GET /api/v1/scheduler`、`POST /api/v1/scheduler/run` |
| 前端 | `web/src/views/PortalView.tsx`、`SchedulerView.tsx`、`App.tsx` | 订阅者门户为默认首页（填邮箱+勾技术栈，提交后提示去邮箱确认）；调度中心展示启用状态、上次结果、运行次数、立即跑一轮；原四视图收进运营后台 |
| 内置 Skill | `skills/huawei-pulse-watcher/SKILL.md` + `scripts/pulse_cli.mjs` | 标准 Agent Skill，CLI 仅用 Node 22 内置 `fetch`，支持 `health/collect/list/ask/dispatch`，零第三方依赖 |
| 质量门禁 | `scripts/presubmit.ps1`、`server/tests/`（17 个测试文件） | Secrets Guard、Server Typecheck/Lint/Tests、Web Typecheck/Lint/Build 七项；**99 passed (99)**，含订阅验证、频率分流、迁移幂等、调度状态、脱敏专项用例 |

---

## 五、华为云产品与 CodeArts 使用链路（**真实 / 计划必须分开写**）

### 5.1 已真实落地

| 华为云产品 / 能力 | 使用方式 | 真实证据 |
| --- | --- | --- |
| **华为云 MaaS**（OpenAI 兼容接口） | 影响等级分级、技术栈打标、行动建议、`/api/v1/ask` 引用问答；`NONE` 时降级 LOCAL_RULE | `docs/evaluation-report.md`：真实 MaaS 12/12 成功、fallback=0、影响等级 12/12、技术栈 12/12、XSS 2/2，平均 6858.0ms / P50 4159.7ms / P95 24019.9ms |
| **华为云官方公开源 / 公告 JSON 接口** | 合规采集（无登录绕过、无 Cookie、无反爬绕过），设置超时与条目上限 | `docs/codearts-evidence.md` 缺陷 1 收敛记录，28 条真实公告入库，最新 2026-12-04 |
| **CodeArts 码道代码智能体（必选开发工具）** | 按 P-01~P-05 分阶段指令完成需求理解 → 架构设计 → 代码生成 → 单元测试 → 缺陷修复 → 云资源联调，全过程留痕 | `AGENTS.md`、`docs/codearts-handoff-guide.md`（P-01~P-06 可直接复制的交付指令）、`docs/codearts-evidence.md`（5 个缺陷收敛与门禁实录） |
| **Agent Skills 机制** | 仓库内置可安装 Skill `huawei-pulse-watcher`；另设计 `auto-deploy` 上云 Skill 接入 | `skills/huawei-pulse-watcher/SKILL.md`、`docs/huaweicloud-deploy-evidence.md` |
| **RDS 兼容 PostgreSQL 16** | `pg` 驱动 + 独立库 `huaweipulse` + 幂等迁移，兼容华为云 RDS | `server/db/migrations/`；**注意：当前联调实例为阿里云 RDS，见 5.2** |
| **DCS Redis 兼容设计** | `ioredis`、`huaweipulse:` 前缀、Lua 原子解锁、`SCAN` 分批失效、TTL、有界内存降级 | `server/src/infra/redis*`、`docs/handoff-mail-and-redis-removal.md`；**当前按设计 `REDIS_ENABLED=false`** |

### 5.2 后续计划 / 当前未执行（**不得写成已完成**）

| 计划项 | 当前状态 | 说明 |
| --- | --- | --- |
| 基于 Skills 关联**华为云 RDS** | **未执行**：当前 `DATABASE_URL` 指向阿里云 RDS（本地联调用） | 官方 Q&A 允许填写后续计划使用的技术；材料中如实说明「本地联调 + 华为云 MaaS 主线」，并把 RDS 迁移列为后续计划 |
| 基于 Skills 开通并启用 **DCS Redis** | **未执行**：`REDIS_ENABLED=false`，走有界内存降级 | 适配器代码已完备，上云阶段可启用 |
| `auto-deploy` **一键部署华为云 ECS** + 公网冒烟（P-06） | **未执行**：无 ECS / EIP / 公网地址，无公网冒烟截图 | `docs/huaweicloud-deploy-evidence.md` 已备好部署指令与 8 项冒烟清单，代金券到位后执行 |
| **AI 开发者空间** | 未使用 | 官方定位为内置华为云凭据的云端开发环境，可用于资源创建与快速部署，列为后续计划 |
| 开源至 Gitee/GitHub 的**截图证明** | **待补**：已有 GitHub 远程 `Aric-byte/huawei_plause.git` 与 Apache-2.0 LICENSE，但本地 50 个变更未提交、公开状态未核验 | 初赛不强制；中国总决赛阶段必需 |

> 红线提醒：**提交的代码等材料须能复现答辩 PPT 展示效果**。因此「云上部署 / 在线 Demo」在正式材料中只能按真实进度表述，本地单端口结果不得冒充公网部署结果。

---

## 六、真实验证数据（可直接引用，2026-12-07）

| 项目 | 真实结果 |
| --- | --- |
| 全仓门禁 | `presubmit.ps1` 七项全 PASSED，`EXIT_CODE=0`（Secrets Guard / Server Typecheck / Server Lint / Server Tests / Web Typecheck / Web Lint / Web Build） |
| 单元测试 | **17 个测试文件，99 passed (99)**；含订阅验证、频率分流、调度状态、脱敏、迁移幂等专项用例 |
| 真实采集 | 官方公告 28 条入库，Fixture 假数据 0 条；次轮采集 43 条全部去重，源状态 OK |
| 真实 MaaS 推理 | `/api/v1/ask` 返回 `generationMode=MAAS` + 2 条真实引用；A/B 评测 12/12，fallback=0 |
| 真实 SMTP 发信 | `POST /api/v1/deliveries/test` → `status=SENT`、`deliveryMode=SMTP`、`errorMessage=None`；日志 5/6 链接均为真实公告 URL（HTTP 200），0 条 Fixture 假链接 |
| 订阅验证闭环 | 未验证订阅被排除（可投递 1）→ 点击确认「订阅已确认」→ 重复点击 HTTP 400 → 验证后可投递 2、实发 1（DRY_RUN 1） |
| 定时调度 | `enabled=true`、`expression=0 9 * * *`、`active=true`、`lastOutcome=SUCCESS`、`runCount=1`；手动触发 `triggered=true, outcome=SUCCESS` |
| 数据库迁移 | 001/002/003/004 全部幂等；004 已在真实 PostgreSQL 实例应用（启动日志 `[migration] applied 004_subscription_verification.sql`） |
| 单端口 | 本地生产构建后 `GET /` 200、`GET /assets/*.js` 200、`GET /health` 200、`GET /api/v1/capabilities` 200 |

---

## 七、团队分工【需人工按真实分工填写】

> 官方 Q&A：分工填「初赛阶段」或「整个项目计划」均可，重点体现协作。官方备赛建议的黄金分工为「算法/模型 1 人 + 工程部署 1 人 + 产品文档与演示 1 人」。

| 角色 | 建议职责（请按实际改写） | 成员 |
| --- | --- | --- |
| 算法 / AI 能力 | 采集源定位、影响分级规则与 MaaS 提示设计、A/B 评测集与量化评测 | 【需人工填写】 |
| 工程 / 部署 | 四层架构、迁移与仓储、调度与邮件链路、单端口托管、门禁与 CI、云资源联调与上云 | 【需人工填写】 |
| 产品 / 文档 / 演示 | 订阅者门户与交互、作品信息收集表、架构文档、演示视频与答辩材料 | 【需人工填写】 |
| 指导教师 | 【需人工填写指导内容】 | 【需人工填写】 |

---

## 八、参赛感言【需人工撰写，本文不代写】

- **收获**（技术层面、解决问题层面）：可从「定位官网公告页真实 JSON 接口」「把 Fixture 假数据从真实链路中剥离」「邮箱验证闭环把体验问题升级为安全红线」「MaaS 不可用时如何优雅降级」等真实经历展开。
- **感言**（团队合作、项目过程体会）：可从「分阶段交付 + 每轮门禁 + 缺陷收敛记录」的协作方式展开。
- 建议附 1~2 张展示核心功能的图片（见下节，目前待补）。

---

## 九、建议随压缩包提交的技术佐证材料（对应官方「代码等技术类文件」提醒）

| 序号 | 材料 | 现状 |
| --- | --- | --- |
| 1 | 项目源码（排除 `node_modules/`、`.env`、`.auto-deploy/`） | 已有 |
| 2 | `AGENTS.md`、`README.md`、`docs/architecture-and-dev-plan.md` | 已有 |
| 3 | `docs/codearts-handoff-guide.md`（P-01~P-06 码道交付指令） | 已有，佐证必选开发工具链路 |
| 4 | `docs/codearts-evidence.md`（研发过程 + 5 个缺陷收敛实录） | 已有，佐证真实性 |
| 5 | `docs/evaluation-report.md`（真实 MaaS A/B 评测） | 已有 |
| 6 | `scripts/presubmit.ps1` 门禁全绿真实输出（截图或文本） | 已有输出，截图待补 |
| 7 | `LICENSE`（Apache-2.0）、`skills/huawei-pulse-watcher/` | 已有，佐证开源与 Skills |
| 8 | 订阅者门户 / 调度中心 / 邮件沙箱预览截图（1~2 张核心功能图） | **待补** |
| 9 | 2~3 分钟核心功能演示视频 | **待补** |
| 10 | 收件箱真实收信截图、码道操作截图、公网冒烟截图、开源社区截图 | **待补**（中国总决赛阶段必需开源截图） |

> **脱敏红线**：所有截图不得出现 AK/SK、数据库密码、`MAAS_API_KEY`、邮箱授权码、完整连接串；截图前先自查。

---

## 十、需人工补充 / 不可代填清单

1. 第一节全部报名信息（学校、队名、队长姓名与手机号、3 名队员、指导教师、队伍合照）。
2. 从官网报名页下载**官方模板 1**，按实际栏目粘贴本文内容（栏目名/顺序/字数限制以模板为准）。
3. 第八节参赛感言（真实体会，不由他人代写）。
4. 第七节团队分工按真实分工改写。
5. 第九节中所有标注「待补」的截图与演示视频。
6. 第五节 5.2 中「未执行」项：**在材料里如实标注为后续计划**，不得改写为已完成。
7. 最终打包命名 `赛题1-学校-队名-队长姓名-手机号`，于 **2026-12-15 18:00 前**上传官网「附件上传」，并确认系统内为最新版本。
