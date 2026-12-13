# 参与贡献（CONTRIBUTING）

感谢你关注 **HuaweiPulse Agent**！在提交 Issue 或 Pull Request 之前，请先阅读本指南与仓库根目录的 [`AGENTS.md`](./AGENTS.md)，以确保改动符合架构、数据库迁移与安全合规规范。

---

## 1. 本地开发环境准备

要求 **Node.js >= 22** 与 **npm**：

```bash
git clone https://github.com/Aric-byte/ict-cloud.git
cd ict-cloud
npm install
```

默认无需外部数据库、Redis 或 API Key 即可运行完整单测与本地离线模式：

```bash
# 运行后端单元测试与接口集成测试
npm run test

# 前后端构建并单端口启动（离线降级模式）
npm run build && npm run start
```

---

## 2. 必须遵守的工程红线

### 四层架构边界

后端代码位于 `server/src/`，严格遵守 **`routes → services → domain ← infra`** 依赖方向：

- `domain/` 必须保持 100% 纯函数，**严禁导入** `express`、`pg`、`ioredis`、`nodemailer`、`node-cron`、`fs`、`http` 等任何 I/O 库（由 `server/tests/domain-purity.test.ts` 自动检查）；
- `services/` 只通过 `domain/ports.ts` 接口编排用例，不直接写 SQL 或发起网络请求；
- `routes/` 只负责参数校验、统一响应包装与错误码映射。

### 数据库幂等迁移

- SQL 迁移文件位于 `server/db/migrations/`，按 `001_`、`002_`、`003_`、`004_` 顺序编号；
- **严禁修改已提交的历史迁移文件**，任何表结构变更必须新增下一编号的幂等迁移脚本（使用 `IF NOT EXISTS`）。

### 安全与合规底线

- **凭据零泄漏**：严禁将数据库密码、华为云 AK/SK、`MAAS_API_KEY`、个人邮箱账号、SMTP 授权码或真实连接串写入源码、文档、测试或截图中；`.env` 不得提交；
- **合规采集边界**：仅允许抓取官方公开页面、公开接口、公开 RSS 与内置 Fixture 源，严禁登录绕过、Cookie 窃取或反爬绕过；
- **XSS 防护**：所有外部采集内容进入邮件或前端展示前必须经过文本清洗、HTML 实体转义与 `http://` / `https://` 协议白名单校验，禁止未脱敏 `dangerouslySetInnerHTML`；
- **降级不中断**：`MAAS`、Redis 或 SMTP 未启用/不可用时必须平滑降级，不得返回 500，且须如实标记 `LOCAL_RULE` 或 `DRY_RUN`。

---

## 3. 提交前必跑质量门禁

在发起 Pull Request 前，请确保全仓七项自动化门禁全部通过（Secrets Guard、Server Typecheck / Lint / Tests、Web Typecheck / Lint / Build）：

```bash
# Linux / macOS
bash scripts/presubmit.sh
```

```powershell
# Windows PowerShell
powershell -ExecutionPolicy Bypass -File scripts/presubmit.ps1
```

---

## 4. Pull Request 建议清单

- [ ] 清晰描述改动动机、影响范围与验证方式；
- [ ] 新增或修改核心逻辑时补充对应的 Vitest 单元测试；
- [ ] 全仓门禁 `presubmit.sh` / `presubmit.ps1` 全部 `PASSED`；
- [ ] 确认未提交 `.env`、个人隐私信息、真实凭据或本机绝对路径；
- [ ] 若改动涉及前端界面或公开接口，同步更新 [`README.md`](./README.md) 或 [`docs/README.md`](./docs/README.md)。
