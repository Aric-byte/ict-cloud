# HuaweiPulse Agent

**华为云生态动态智能感知、变更分级与精准邮箱推送平台 + 可安装 Agent Skill**

[![License](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22-339933.svg)](./package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg)](./server/tsconfig.json)
[![Tests](https://img.shields.io/badge/Vitest-17%20files%20%7C%2099%20passed-brightgreen.svg)](#评测与量化指标)

> 第十一届华为 ICT 大赛中国创新赛 · 赛题一（基于华为云产品打造 AI 创新应用）参赛作品。  
> 仓库地址：<https://github.com/Aric-byte/ict-cloud>

---

## 目录

- [项目简介](#项目简介)
- [核心功能](#核心功能)
- [界面预览](#界面预览)
- [使用流程](#使用流程)
- [系统架构](#系统架构)
- [快速开始](#快速开始)
- [评测与量化指标](#评测与量化指标)
- [华为云产品使用说明](#华为云产品使用说明)
- [核心 API 速查](#核心-api-速查)
- [仓库结构](#仓库结构)
- [文档导航与开源协议](#文档导航与开源协议)

---

## 项目简介

华为云产品动态、停售/下线通告与安全公告分散在多个官方页面，传统消息中心往往面向运维全量泛推，开发者容易面临四个实际痛点：

1. **信息分散、难以及时感知**：关注 RDS、ECS、ModelArts、CodeArts 等多个云服务时，需要手动巡检官网公告页；
2. **只给原文链接、难判业务影响**：看不到变更是否属于破坏性下线/高危安全修复、涉及哪些技术栈以及该如何处理；
3. **重复推送与通知疲劳**：常规脚本按 URL 或时间轮询，容易重复推送未实质变更的内容；
4. **邮箱冒用与骚扰风险**：缺少订阅者邮箱所有权校验时，任意填写他人邮箱即可触发垃圾邮件。

**HuaweiPulse Agent** 构建了「**官方公开源合规采集 → 内容指纹去重与语义 Diff → 华为云 MaaS 影响分级 → 邮箱所有权验证与频率分流推送**」全链路闭环，并以 **Web 应用（订阅门户 + 运营工作台）+ 零依赖 Agent Skill** 双形态交付。在断网、未配置数据库或未配置付费云服务时，系统可平滑降级至有界内存仓储、`LOCAL_RULE` 本地规则引擎与 `DRY_RUN` 沙箱邮件预览，保证本地评审与演示零阻断。

---

## 核心功能

### 1. 合规公开源采集、内容指纹去重与 Snapshot Diff

- **合规官方源采集**：通过华为云官网公告页自身使用的公开 JSON 接口（`PORTAL_JSON`，域名白名单限定 `huaweicloud.com` 及其子域名）获取公开公告，无需登录、不窃取 Cookie、不做反爬绕过；内置 10 秒请求超时、单源 20 条上限、响应体 5 MB 上限与采集防抖/互斥锁。
- **采集字段与指纹机制**：`PORTAL_JSON` 采集器提取每条官方公告的**标题、发布时间、公告类型**（以及官方原文链接与外部 ID），经文本规范化后拼接计算 **SHA-256 内容指纹**，结合缓存与数据库唯一约束实现幂等去重。
- **同 URL 语义级 Snapshot Diff**：当同一 URL 对应的规范化内容指纹发生变化时，通过 LCS 算法计算行级与段落级差异（超大文本自动降级为多重集合比对避免内存膨胀），结构化记录新增/删除行段。

### 2. 华为云 MaaS 影响分级、行动建议与带引用问答

- **结构化 AI 分析**：接入华为云 MaaS（OpenAI 兼容 Chat Completions 接口），对动态自动判定影响等级（`HIGH` / `MEDIUM` / `INFO`）、识别 7 类关联技术栈（`RDS` / `DCS` / `ECS` / `ModelArts` / `openGauss` / `CodeArts` / `ICT_CONTEST`）、生成中文摘要与 2~3 条开发者行动建议。
- **生态智能问答（`POST /api/v1/ask`）**：基于已采集动态回答自然语言问题，返回带官方原文链接的引用卡片（`citations`）。
- **优雅降级与透明标识**：当 `MAAS_PROVIDER_TYPE=NONE` 或 MaaS 请求失败、超时、返回非法 JSON 时，自动回退到本地确定性规则分类器，并在接口、卡片与问答响应中**显式标注 `generationMode=LOCAL_RULE`**，绝不将本地规则输出冒充为大模型结果。

### 3. 订阅者主权验证、频率分流与 XSS 安全邮件

- **邮箱所有权一次性验证**：新增订阅或换绑邮箱时生成 32 字节密码学随机令牌，数据库仅存储加盐 SHA-256 哈希；只有点击发往本人邮箱的确认链接后（`verifiedAt` 非空），订阅才会进入推送队列，令牌一次性使用，从机制上杜绝冒用邮箱骚扰。
- **技术栈画像与频率分流**：按订阅者关注的技术栈交集与最低影响等级（`HIGH` / `MEDIUM` / `INFO`）精准过滤；支持 `IMMEDIATE`（采集入库后即时触发）与 `DAILY`（服务端 `node-cron` 每日 `09:00` 合并摘要）两种真实生效的推送频率，并由稳定去重键防止重复投递。
- **双模式投递与安全防线**：支持 Nodemailer 真实 SMTP 发信与 `DRY_RUN` 本地安全落库预览；外部内容统一经 `sanitizeExternalText` 清洗、HTML 全量实体转义及 `http://` / `https://` 协议白名单校验，前端预览采用 `<iframe sandbox>` + `srcDoc` 隔离，日志与错误信息经 `redactSecrets` 自动脱敏。

### 4. Web 控制台 + 内置 Agent Skill + 单端口托管

- **双身份 Web 界面**：默认入口为面向普通用户的**订阅门户**，一键切换至面向管理员的**运营工作台**（动态雷达、精准订阅、推送审计、智能问答、调度中心五视图）。
- **可安装 Agent Skill**：仓库内置标准 Skill [`skills/huawei-pulse-watcher/`](./skills/huawei-pulse-watcher/SKILL.md)，配套零第三方依赖的 `pulse_cli.mjs`（仅使用 Node.js 22 内置 `fetch`），可供智能体直接执行采集、查询、问答与推送。
- **单端口一体托管**：生产模式下 Express 在单端口同时提供 `/api/v1/*`、`/health` 与 `web/dist/` 静态前端托管（含 SPA 回退），附带多阶段 `Dockerfile` 与 `docker-compose.yml`。

---

## 界面预览

> 以下截图均来自本地离线演示模式真实运行画面（能力状态栏如实显示内存降级、`REDIS_ENABLED=false`、`LOCAL_RULE` 兜底与 `DRY_RUN` 预览），画面中仅使用 `demo@example.com` / `pending@example.com` 等脱敏占位数据，不含任何真实凭据或个人信息。

### 1. 订阅门户（面向订阅者）

面向开发者的极简自助入口：填写接收邮箱、勾选关注技术栈、选择「每日摘要」或「即时推送」，提交后触发邮箱所有权确认。

![订阅门户首页](./docs/images/01-portal-home.png)

### 2. 动态雷达看板（运营工作台 · 01）

聚合华为云公开公告，支持按影响等级、技术栈与关键词筛选，查看行动建议与 Snapshot Diff；顶部绿色横幅展示次轮采集 **43 条全部幂等去重** 的真实结果，每张卡片显式标注 `LOCAL_RULE` / `MAAS` 生成模式。

![动态雷达看板](./docs/images/02-radar-dashboard.png)

### 3. 精准订阅管理（运营工作台 · 02）

集中管理订阅画像与邮箱验证状态，直观区分已完成确认的「启用中」订阅与未验证的「待邮箱确认」订阅，支持重发确认邮件、测试简报与立即触发推送。

![精准订阅管理](./docs/images/03-subscriptions-verified.png)

### 4. 定时推送调度中心（运营工作台 · 05）

可视化展示服务端 `node-cron` 调度状态（默认 `0 9 * * *` 每日 09:00）、累计执行轮次、上次执行结果与频率分流规则，支持运维手动触发一轮采集与推送。

![定时推送调度中心](./docs/images/04-scheduler-center.png)

### 待补充截图占位说明

当前仓库已收录 5 张经脱敏检查的核心功能截图（含下方折叠区中的邮箱确认成功页）。若后续在干净演示数据或在线模式下补充截图，建议统一存放于 `docs/images/` 并遵循以下命名与脱敏规范（严禁出现真实邮箱、API Key、连接串、公网凭据或浏览器书签栏）：

| 建议文件名 | 对应场景 | 状态 | 备注 |
| --- | --- | --- | --- |
| `docs/images/01-portal-home.png` | 订阅门户首页 | 已就绪 | 已在上方展示 |
| `docs/images/02-radar-dashboard.png` | 动态雷达与去重看板 | 已就绪 | 已在上方展示 |
| `docs/images/03-subscriptions-verified.png` | 精准订阅与双状态管理 | 已就绪 | 已在上方展示 |
| `docs/images/04-scheduler-center.png` | 定时推送调度中心 | 已就绪 | 已在上方展示 |
| `docs/images/05-subscription-confirmed.png` | 邮箱所有权验证通过页 | 已就绪 | 见下方「订阅者路径」折叠预览 |
| `docs/images/06-delivery-preview.png` | 推送审计与 `<iframe sandbox>` 邮件预览 | 占位待补 | 建议在纯真实公告 + 脱敏订阅者名下重拍 |
| `docs/images/07-ask-maas.png` | 生态智能问答（真实 `MAAS` 模式） | 占位待补 | 建议在开启真实 MaaS 且仅含真实公告时补拍 |
| `docs/images/08-cloud-smoke.png` | 云上 ECS 公网健康检查与冒烟 | 占位待补 | 仅在后续开通华为云 ECS 完成公网部署后补充 |

---

## 使用流程

平台围绕**订阅者**与**运营者 / 智能体开发者**设计了两条清晰的使用路径：

### 路径 A：订阅者（零运维自助收简报）

1. **打开订阅门户**：访问系统首页（默认进入「订阅门户」模式）。
2. **配置订阅画像**：填写个人可访问的接收邮箱、选填称呼、多选关注的技术栈（不选默认接收全部）、选择推送频率（`每日摘要` 或 `即时推送`），点击「提交订阅并发送确认邮件」。
3. **验证邮箱所有权**：
   - 在真实 SMTP 模式下，前往邮箱点击一次性确认链接；
   - 在本地 `DRY_RUN` 演示模式下，页面会直接给出一次性确认链接按钮，点击即可体验验证闭环。
4. **自动接收精准简报**：验证通过后，系统将按所选频率与画像自动过滤推送（`DAILY` 每日 09:00 合并推送，`IMMEDIATE` 采集新动态后即时推送），未验证邮箱不会收到任何推送邮件。

<details>
<summary>点击查看：邮箱所有权验证通过页面截图（docs/images/05-subscription-confirmed.png）</summary>

![邮箱所有权验证通过页](./docs/images/05-subscription-confirmed.png)

</details>

### 路径 B：运营者 / 开发者（工作台运维或 Agent Skill 调用）

#### 方式一：通过 Web「运营工作台」操作

1. 点击页面顶部切换至 **运营工作台**，通过状态栏实时查看 PostgreSQL、Redis、华为云 MaaS 与邮箱投递的当前运行模式。
2. **01 动态雷达**：点击「一键立即采集」触发公开源抓取，按影响等级/技术栈/关键词筛选公告，点击卡片「查看 Snapshot Diff」检查同 URL 正文修订记录。
3. **02 精准订阅**：新增/编辑/启停订阅画像，查看验证状态，重发确认邮件，或针对已验证订阅触发「发送测试简报」/「按当前动态立即推送」。
4. **03 推送审计**：查看 `SENT` / `DRY_RUN` / `FAILED` 历史投递日志，右侧在 `<iframe sandbox>` 中安全预览 HTML 简报渲染效果。
5. **04 智能问答**：输入自然语言问题（如近期某技术栈的高影响变更），获取带官方原文引用与生成模式标注（`MAAS` 或 `LOCAL_RULE`）的回答。
6. **05 调度中心**：查看定时任务表达式、累计执行次数与上次结果，或点击「立即执行一轮」手动触发「采集 → 每日摘要投递」闭环。

#### 方式二：通过内置 Agent Skill（`pulse_cli.mjs`）调用

安装或引用 [`skills/huawei-pulse-watcher/`](./skills/huawei-pulse-watcher/SKILL.md) 后，可直接由智能体或终端执行零依赖 CLI 命令：

```bash
# 1. 检查服务与四项能力健康状态
node skills/huawei-pulse-watcher/scripts/pulse_cli.mjs health

# 2. 触发一轮公开源采集（可选 --source 指定源编码）
node skills/huawei-pulse-watcher/scripts/pulse_cli.mjs collect

# 3. 按影响等级与技术栈检索动态
node skills/huawei-pulse-watcher/scripts/pulse_cli.mjs list --impact HIGH --stack RDS

# 4. 基于已采集动态发起带引用问答
node skills/huawei-pulse-watcher/scripts/pulse_cli.mjs ask --question "最近 RDS 和 ModelArts 有什么高影响变更？"

# 5. 按活跃且已验证订阅画像触发精准推送（或 --test <subscriptionId> 生成测试简报）
node skills/huawei-pulse-watcher/scripts/pulse_cli.mjs dispatch
```

> 可通过环境变量 `HUAWEIPULSE_BASE_URL` 或参数 `--base-url http://127.0.0.1:3000` 指定目标地址。

---

## 系统架构

### 分层架构（严格遵循 `routes → services → domain ← infra`）

`domain/` 层不导入任何外部 I/O 库（由 `server/tests/domain-purity.test.ts` 自动化守卫），全部核心算法为 100% 纯函数，确保可单测、可降级、易移植。

```mermaid
flowchart TB
    subgraph Clients["双形态入口"]
        Portal["Web 订阅门户 (PortalView)"]
        Console["Web 运营工作台 (5 视图)"]
        Skill["内置 Agent Skill (pulse_cli.mjs)"]
    end

    subgraph Server["HuaweiPulse Agent 单端口服务 (Node.js 22 + Express 4)"]
        Routes["routes/ HTTP API 与静态托管 (校验 / 统一响应 / traceId)"]
        Services["services/ 应用编排层 (Collect / Subscription / Delivery / Ask / Scheduler)"]
        Domain["domain/ 纯领域层 (零 I/O: 指纹 / LCS Diff / 本地规则 / 订阅匹配 / XSS 清洗 / 邮件模板 / 端口接口)"]
        Infra["infra/ 基础设施适配器层 (PortalJsonFetcher / PgRepo / RedisCache / MaaSClient / Mailer / Cron)"]
    end

    subgraph External["外部依赖与降级路径"]
        PortalAPI["华为云官网公开公告 JSON 接口 (已接入)"]
        MaaS["华为云 MaaS API (已评测 / 失败降级 LOCAL_RULE)"]
        PG["PostgreSQL 16 (RDS 兼容设计 / 无配置降级内存仓储)"]
        Redis["Redis 7 (DCS 兼容设计 / 默认关闭走有界内存)"]
        SMTP["SMTP 邮件服务 (未配置自动切换 DRY_RUN 预览)"]
    end

    Portal --> Routes
    Console --> Routes
    Skill --> Routes
    Routes --> Services
    Services --> Domain
    Infra --> Domain
    Services -.->|"通过 ports 接口调用"| Infra

    Infra --> PortalAPI
    Infra --> MaaS
    Infra --> PG
    Infra --> Redis
    Infra --> SMTP
```

### 核心数据流闭环

```mermaid
flowchart LR
    A["定时 Cron / 手动触发采集"] --> B["公开 JSON 接口抓取 (标题/时间/类型)"]
    B --> C["正文规范化与 SHA-256 指纹去重"]
    C -->|"新条目或同 URL 变更"| D["LCS 行/段级 Snapshot Diff"]
    C -->|"指纹已存在"| Z1["幂等跳过"]
    D --> E["华为云 MaaS 分级打标 (异常降级 LOCAL_RULE)"]
    E --> F["筛选已验证且启用订阅 (verifiedAt 非空)"]
    F --> G["技术栈交集与最低影响等级匹配"]
    G --> H["频率分流 (IMMEDIATE 即时 / DAILY 09:00)"]
    H --> I["XSS 转义 HTML 渲染 + 投递去重键"]
    I --> J["SMTP 发信 或 DRY_RUN 沙箱落库审计"]
```

---

## 快速开始

### 环境要求

- **Node.js >= 22**（使用原生 `fetch` 与 `process.loadEnvFile`）
- **npm**（支持 Workspaces）
- 可选：PostgreSQL 16、Redis 7、Docker / Docker Compose

### 方式一：零云依赖一键本地运行（推荐初赛离线复现）

无需开通任何云服务、无需配置数据库或 SMTP 密钥，默认进入 **有界内存仓储 + `LOCAL_RULE` 本地规则 + `DRY_RUN` 邮件沙箱预览** 模式：

```bash
# 1. 克隆仓库
git clone https://github.com/Aric-byte/ict-cloud.git
cd ict-cloud

# 2. 安装前后端依赖
npm install

# 3. 构建后端与前端静态资源
npm run build

# 4. 启动单端口一体化服务（默认端口 3000）
npm run start
```

启动后在浏览器访问 `http://127.0.0.1:3000` 即可完整体验订阅门户与运营工作台；访问 `http://127.0.0.1:3000/health` 可查看当前脱敏健康状态。

> 说明：离线内存模式下默认启用内置离线演示源 `LOCAL_FIXTURE_DEMO` 以保证断网可演示；连接 PostgreSQL 16 时，系统启动会自动执行 `001`~`004` 幂等迁移，其中 `003_disable_fixture.sql` 会自动禁用 Fixture 源以确保生产库仅保留真实官方公告。

### 方式二：前后端开发模式（热更新）

分别在两个终端运行：

```bash
# 终端 1：后端 tsx 监听模式（默认 3000 端口）
npm run dev

# 终端 2：前端 Vite 开发服务器（自动代理 /api 与 /health）
npm run dev:web
```

### 方式三：接入 PostgreSQL / 华为云 MaaS / SMTP

复制环境变量模板并按需填写（`.env` 已被 `.gitignore` 忽略，**严禁提交到仓库**）：

```bash
cp .env.example .env
```

常用核心环境变量说明（完整列表见 [`.env.example`](./.env.example)）：

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 单端口服务监听端口 |
| `DATABASE_URL` | 空（降级内存） | PostgreSQL 16 连接串（独立库名 `huaweipulse`，启动自动执行幂等迁移） |
| `REDIS_ENABLED` | `false` | `false` 时走有界内存缓存与限流（上限 5000 条）；需对接 Redis 7 时改为 `true` |
| `MAAS_PROVIDER_TYPE` | `NONE` | `NONE` 走本地确定性规则并标注 `LOCAL_RULE`；填 `MAAS` 并配 `MAAS_API_KEY` 启用华为云 MaaS |
| `MAIL_ENABLED` | `false` | `false` 走 `DRY_RUN` 安全落库预览；填 `true` 并配 `MAIL_HOST/USER/PASS` 启用真实 SMTP |
| `CRON_ENABLED` / `CRON_SCHEDULE` | `true` / `0 9 * * *` | 定时调度开关与 Cron 表达式（每日 09:00 处理 `DAILY` 订阅） |
| `PUBLIC_BASE_URL` | `http://localhost:3000` | 邮箱确认链接的访问前缀 |

### 方式四：Docker Compose 一键编排（已预置容器配置）

```bash
# 需在 .env 或当前 shell 中设置 POSTGRES_PASSWORD 与 REDIS_PASSWORD
docker compose up --build
```

### 运行全仓质量门禁与评测脚本

```bash
# Linux / macOS 执行七项自动化门禁
bash scripts/presubmit.sh
```

```powershell
# Windows PowerShell 执行七项自动化门禁
powershell -ExecutionPolicy Bypass -File scripts/presubmit.ps1

# 离线基线评测（MAAS_PROVIDER_TYPE=NONE，零费用、零网络请求）
npm run eval:offline

# 华为云 MaaS 真实 A/B 评测（需在进程环境变量中配置 MAAS_API_KEY）
npm run eval:maas
```

---

## 评测与量化指标

以下数据均来自本仓库真实执行记录，均可按上述脚本重新复现，不做任何推测或虚构。

### 1. 工程质量门禁与单元测试

| 检查项 | 执行结果 | 说明 |
| --- | --- | --- |
| Secrets Guard（凭据防泄漏扫描） | **PASSED** | 全仓扫描无明文密钥、私钥、授权码或真实连接串 |
| Server Typecheck & ESLint | **PASSED** | `tsconfig.json` + `tsconfig.test.json` 严格模式零报错 |
| Server Vitest 单元测试与接口集成测试 | **17 个文件 / 99 项测试全通过** | 覆盖领域纯洁性、指纹去重、Snapshot Diff、订阅验证、频率分流、XSS 防护、MaaS 降级、Redis 降级、SQL 迁移幂等与调度器 |
| Web Typecheck / ESLint / Vite Build | **PASSED** | React 18 + Vite 5 生产包构建通过 |

### 2. 真实官方公告采集与去重验证

- **采集字段范围**：当前 `PORTAL_JSON` 采集器仅从华为云官网公开公告 JSON 接口提取**标题、发布时间、公告类型**（附官方原文链接），并据此构造内容指纹（见 [`portal-json-fetcher.ts`](./server/src/infra/portal-json-fetcher.ts)）。
- **真实采集实测**（PostgreSQL 持久化环境，详见 [`docs/codearts-evidence.md`](./docs/codearts-evidence.md)）：
  - 禁用并清理 Fixture 源后，首轮真实采集净入库 **28 条**华为云官方真实公告；
  - 次轮采集抓取 **43 条**记录，**全部命中 SHA-256 内容指纹去重**（新增 0 条，源状态 `OK`），验证了增量采集链路的幂等性。

### 3. 华为云 MaaS vs 本地规则（`LOCAL_RULE`）A/B 评测

使用冻结评测集 [`tests/datasets/pulse_eval_cases.json`](./tests/datasets/pulse_eval_cases.json)（v1.0.0，12 条用例，覆盖 `HIGH`/`MEDIUM`/`INFO` 分级、全部 7 个技术栈标签及 2 条含 `<script>` / `javascript:` 的 XSS 注入用例），完整原始报告见 [`docs/evaluation-report.md`](./docs/evaluation-report.md) 与 [`docs/evaluation-baseline-offline.md`](./docs/evaluation-baseline-offline.md)：

| 评测指标 | `LOCAL_RULE` 本地基线 | 华为云 MaaS 真实推理 |
| --- | --- | --- |
| 用例总数 | 12 | 12 |
| MaaS 成功调用 / 回退次数 | 纯本地（0 网络请求） | **12 / 12 成功，回退 0 次** |
| 影响等级准确率 | 12 / 12（100.0%） | 12 / 12（100.0%） |
| 技术栈识别覆盖率 | 12 / 12（100.0%） | 12 / 12（100.0%） |
| XSS 危险片段清洗通过率 | 2 / 2（100.0%） | 2 / 2（100.0%） |
| 响应延迟（平均 / P50 / P95） | 本地即时（N/A） | **6858.0 ms** / 4159.7 ms / 24019.9 ms |
| 摘要详尽度对照 | 平均约 45 字（规则模板） | 平均约 105 字（含风险影响与场景化建议） |

> **评测局限性如实说明**：该 12 条冻结评测集为按华为云官方公告风格**人工构造**的模拟文本，样本量较小；其作用在于可复现地验证分级规则、技术栈识别、MaaS 接口契约与 XSS 清洗防线的正确性，不代表大规模生产语料上的统计准确率结论。后续计划随真实公告持续沉淀，抽样标注真实数据扩充评测集。

---

## 华为云产品使用说明

为确保初赛评审口径客观透明，以下严格区分**已真实落地**与**兼容设计 / 尚未开通**：

### 已真实落地

| 华为云产品 / 能力 | 当前使用方式 | 验证依据 |
| --- | --- | --- |
| **华为云码道（CodeArts 代码智能体）** | 贯穿架构搭建、四层后端与 React 前端编码、单元测试补齐、缺陷收敛与门禁验证全过程 | [`AGENTS.md`](./AGENTS.md)、[`docs/codearts-evidence.md`](./docs/codearts-evidence.md) |
| **华为云 MaaS（OpenAI 兼容接口）** | 用于公告影响分级、技术栈打标、摘要/行动建议生成与 `/api/v1/ask` 引用问答；不可用时自动降级并标注 `LOCAL_RULE` | [`docs/evaluation-report.md`](./docs/evaluation-report.md)（12/12 成功、回退 0、平均 6858.0 ms） |
| **华为云官网公开公告接口** | 合规抓取公开公告列表（标题/发布时间/类型），无登录绕过、无 Cookie 窃取 | [`server/src/infra/portal-json-fetcher.ts`](./server/src/infra/portal-json-fetcher.ts)（28 条入库、次轮 43 条去重） |
| **Agent Skills 机制** | 内置标准可安装 Skill `huawei-pulse-watcher`（`SKILL.md` + 零依赖 CLI） | [`skills/huawei-pulse-watcher/SKILL.md`](./skills/huawei-pulse-watcher/SKILL.md) |

### 兼容设计 / 尚未开通（当前未集成华为云实例）

| 华为云产品 | 代码侧兼容设计情况 | 当前真实状态 |
| --- | --- | --- |
| **华为云 RDS（PostgreSQL 16）** | 已实现标准 `pg` Repository、独立库名 `huaweipulse` 及 `001`~`004` 幂等迁移，配置 `DATABASE_URL` 即可直连 | **华为云 RDS 尚未开通**（无华为云 RDS 实例；离线演示默认使用有界内存仓储，外部 PostgreSQL 仅用于本地联调验证） |
| **华为云 DCS（Redis 7）** | 已实现 `ioredis` 适配器、`huaweipulse:` 键前缀、TTL、Lua 原子解锁、`SCAN` 分批失效及有界内存降级（上限 5000 条） | **华为云 DCS 尚未开通**（当前默认 `REDIS_ENABLED=false`，走有界内存降级，无华为云 DCS 实例） |
| **华为云 ECS + `auto-deploy`** | 已实现单端口前后端一体托管（`GET /health` + SPA 回退）并预置 `Dockerfile` 与 `docker-compose.yml` | **华为云 ECS 尚未开通**（已完成本地单端口生产构建验证，尚未执行公网部署与公网冒烟，详见 [`docs/huaweicloud-deploy-evidence.md`](./docs/huaweicloud-deploy-evidence.md)） |

---

## 核心 API 速查

所有 JSON 接口统一返回 `{ code, message, data, traceId }`，错误日志自动脱敏：

| 方法与路径 | 功能说明 |
| --- | --- |
| `GET /health` | 服务健康状态（PostgreSQL / Redis / MaaS / Mail 实时模式，无凭据） |
| `GET /api/v1/capabilities` | 前端状态栏能力探测 |
| `GET /api/v1/sources` | 查看已配置的采集源与最近抓取状态 |
| `POST /api/v1/items/collect` | 触发合规采集、指纹去重、Snapshot Diff、分析并即时推送 `IMMEDIATE` 订阅 |
| `GET /api/v1/items` / `GET /api/v1/items/:id` | 分页筛选动态列表 / 获取单条详情与 Snapshot Diff 记录 |
| `POST /api/v1/ask` | 基于已采集动态的自然语言问答，返回引用出处与 `generationMode` |
| `GET/POST /api/v1/subscriptions`、`PATCH /:id` | 订阅画像列表、创建与更新（换绑邮箱自动重置验证状态） |
| `GET /api/v1/subscriptions/verify?token=...` | 邮箱所有权一次性令牌确认页面 |
| `POST /api/v1/subscriptions/:id/resend` | 重发邮箱确认邮件 |
| `POST /api/v1/deliveries/dispatch`、`POST /test`、`GET /`、`GET /:id` | 按画像精准推送、生成测试简报、查询投递审计与 HTML 预览 |
| `GET /api/v1/scheduler`、`POST /api/v1/scheduler/run` | 查询定时调度状态 / 手动触发一轮「采集 + 每日摘要投递」 |

---

## 仓库结构

```text
.
├── server/                       # Node.js 22 + TypeScript 5 + Express 4 后端
│   ├── src/
│   │   ├── domain/               # 纯领域层（零 I/O：指纹、LCS Diff、规则分类、订阅匹配、XSS 清洗、邮件渲染、ports）
│   │   ├── services/             # 应用编排层（Collect / Subscription / Delivery / Ask / Scheduler）
│   │   ├── infra/                # 基础设施适配器（PortalJsonFetcher / Pg / Redis / MaaS / Mailer / Cron）
│   │   └── routes/               # Express HTTP API 与单端口静态托管
│   ├── db/migrations/            # 001~004 幂等 SQL 迁移脚本
│   ├── fixtures/                 # 离线演示与单测用 Fixture 样本（生产库经 003 迁移自动禁用）
│   └── tests/                    # 17 个 Vitest 测试文件（99 项单元测试与接口集成测试）
├── web/                          # React 18 + TypeScript 5 + Vite 5 单页工作台（订阅门户 + 运营五视图）
├── skills/huawei-pulse-watcher/  # 内置可安装 Agent Skill（SKILL.md + 零依赖 pulse_cli.mjs）
├── tests/                        # 冻结评测集（pulse_eval_cases.json）与 A/B 评测脚本
├── scripts/                      # 跨平台自动化门禁脚本（presubmit.ps1 / presubmit.sh）
├── docs/                         # 文档中心、真实评测报告、过程留痕与精选截图（docs/images/）
├── Dockerfile                    # 多阶段生产容器构建配置
├── docker-compose.yml            # PostgreSQL + Redis + App 本地编排配置
├── .env.example                  # 无凭据环境变量模板
├── CONTRIBUTING.md               # 贡献指南、架构红线与安全规范
└── LICENSE                       # Apache License 2.0
```

---

## 文档导航与开源协议

- 完整文档索引与历史快照口径说明：[`docs/README.md`](./docs/README.md)
- 研发执行规范与安全红线：[`AGENTS.md`](./AGENTS.md)
- 华为云 MaaS 真实 A/B 评测报告：[`docs/evaluation-report.md`](./docs/evaluation-report.md)
- 本地规则离线评测基线：[`docs/evaluation-baseline-offline.md`](./docs/evaluation-baseline-offline.md)
- 内置 Agent Skill 说明文档：[`skills/huawei-pulse-watcher/SKILL.md`](./skills/huawei-pulse-watcher/SKILL.md)
- 贡献与协作指南：[`CONTRIBUTING.md`](./CONTRIBUTING.md)

本项目采用 **[Apache License 2.0](./LICENSE)** 开源协议。
