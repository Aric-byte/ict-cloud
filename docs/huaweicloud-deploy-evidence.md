# HuaweiPulse Agent — 部署与公网冒烟证据

> 用途：P-06 上云部署的留证模板与当前状态记录。
> **当前状态：P-06 未执行 apply。** 无 ECS / EIP / 公网地址，未完成公网冒烟。本文不伪造任何云资源 ID、公网 IP 或成功截图。
> **2026-12-12 更新**：① 已用隔离端口 3114 完成本地 8 项全链路冒烟（52 项断言全 PASS，详见 `scripts/smoke-v2.ps1` 与 `docs/local-smoke-output.txt`），作为初赛离线演示证据；② 已备好原生 Terraform 上云配置 `deploy/`（validate 通过）与执行手册 `docs/huawei-cloud-runbook.md`，待用户注入 AK/SK 并确认费用后执行；不冒充公网部署。

---

## 1. 当前状态总览

| 部署项 | 状态 | 说明 |
| --- | --- | --- |
| 本地单端口（3114，隔离离线） | `PASS` | 2026-12-12 实测：前后端同端口托管，四视图 SPA 回退，8 项冒烟 52 断言全 PASS |
| 本地生产构建 | `PASS` | `server` build + `web` build 均通过，`web/dist` 存在 |
| 容器化预置 | `PASS`（静态） | 根目录 `Dockerfile`、`docker-compose.yml` 已提供，未实际 `docker build` |
| P-06 Terraform IaC 配置 | `PASS`（校验） | 2026-12-12：`deploy/` 已编写并通过 `terraform fmt -check` 与 `terraform validate`（Success）；Provider 1.101.0 已 init 下载 |
| P-06 实际 apply / auto-deploy | **未执行** | 待用户本人注入 AK/SK、确认按量计费费用；执行手册见 `docs/huawei-cloud-runbook.md` |
| ECS / EIP / 安全组 | **未执行** | 无资源创建记录 |
| 公网健康检查与冒烟 | **未执行** | 无公网地址，无法验证 |
| 部署证据截图 / 录屏 | **未执行** | 待部署后人工留存 |

---

## 2. 已完成的本地单端口证据（可复用为答辩离线演示）

启动命令（本地，独立端口避免与旧实例混用）：

```bash
PORT=3100 node server/dist/index.js
```

真实输出：

```text
[server] HuaweiPulse Agent 已启动：http://0.0.0.0:3100
  (db=POSTGRES, redis=DISABLED, maas=MAAS, mail=SMTP, cron=DISABLED)

GET /                 -> HTTP 200  text/html
GET /assets/*.js      -> HTTP 200
GET /health           -> HTTP 200  code=0  status=ok
GET /api/v1/capabilities -> HTTP 200  code=0（数据库/Redis/MaaS/Mail 四项脱敏状态）
```

前端四视图（React 18 + Vite 5，单端口静态托管 + SPA 回退）：

- 视图 A 动态雷达看板：影响等级 / 技术栈 / 关键词筛选、Snapshot Diff 弹窗、一键采集
- 视图 B 邮箱精准订阅：订阅增删改与启停、测试简报、立即推送
- 视图 C 推送审计与邮件预览：SENT / DRY_RUN / FAILED 记录 + `<iframe sandbox srcDoc>` 安全预览
- 视图 D 生态智能问答：`POST /api/v1/ask` + 引用来源卡片

静态托管实现位置：`server/src/app.ts`（`express.static(staticDir)` + `app.get('*')` SPA 回退，排除 `/api/` 与 `/health`）。

---

## 3. P-06 部署前置条件（待办）

1. 本机安装 Python 3.10+、Git Bash（含 `ssh` / `scp`）、Terraform 1.8.0+。
2. 在码道安装官方 `auto-deploy` Skill：`帮我安装 auto-deploy skill，Skill 地址是：https://gitcode.com/weixin_43883336/auto-deploy`。
3. 准备华为云 AK/SK（仅注入进程环境变量，**不入仓库**）：
   - `$env:HW_ACCESS_KEY="<你的AK>"`
   - `$env:HW_SECRET_KEY="<你的SK>"`
4. 准备仓库外的生产环境变量文件 `.env.prod`（含 `PORT=3000`、RDS `DATABASE_URL`、MaaS `MAAS_*`、SMTP `MAIL_*`），通过 `--env-file` 注入；禁止写入部署报告。
5. 代金券到位；确认华为云 RDS 已就绪（当前 RDS 为阿里云，用于本地联调）。

---

## 4. P-06 部署指令（届时复制给码道）

```text
请先确认项目根目录 package.json、web 构建脚本与 .gitignore 已忽略 .auto-deploy/，
然后使用已安装的 auto-deploy skill 将 HuaweiPulse Agent 部署到华为云 ECS：
1. 应用名：huawei-pulse，区域：cn-north-4，规格：small（2核4G）。
2. 通过 --env-file 安全注入外部环境配置文件（PORT=3000、RDS DATABASE_URL、MAAS_*、MAIL_*），
   严禁将环境变量值写入部署报告或文档。
3. 部署完成后验证 GET http://<公网IP>:3000/health、GET /api/v1/capabilities
   与浏览器访问看板、触发采集、预览邮件及发起 /ask 问答。
4. 将脱敏后的部署步骤与验证摘要记录到 docs/huaweicloud-deploy-evidence.md，
   提醒人工核对控制台截图与录屏，演示结束后用 auto-deploy skill 清理临时资源。
```

---

## 5. 公网冒烟检查清单（待部署后逐项取证）

| 序号 | 检查项 | 方法 | 期望 | 取证 | 状态 |
| --- | --- | --- | --- | --- | --- |
| 1 | 健康检查 | `GET http://<公网IP>:3000/health` | HTTP 200 `code=0` | 终端输出截图 | 未执行 |
| 2 | 能力状态 | `GET /api/v1/capabilities` | 四项脱敏状态，无凭据 | 终端输出截图 | 未执行 |
| 3 | 看板四视图 | 浏览器访问 `http://<公网IP>:3000/` | 四视图渲染正常 | 浏览器截图 | 未执行 |
| 4 | 一键采集 | 看板按钮或 `POST /api/v1/items/collect` | 真实公告入库、源状态 OK | 终端 + 看板截图 | 未执行 |
| 5 | 邮件预览 | 视图 C 打开 `iframe sandbox` 预览 | HTML 渲染、链接真实可达 | 浏览器截图 | 未执行 |
| 6 | 生态问答 | `POST /api/v1/ask` | `generationMode=MAAS`、含引用 | 终端输出截图 | 未执行 |
| 7 | 调度接口 | `GET /api/v1/scheduler`、`POST /api/v1/scheduler/run` | 状态可读、手动触发成功 | 终端输出截图 | 未执行 |
| 8 | 安全组 | 云控制台安全组规则 | 仅放行业务端口，禁止 0.0.0.0/0 的数据库端口 | 脱敏截图 | 未执行（本地以 Compose 凭据占位符静态核验代替） |

### 本地离线冒烟结果（2026-12-12，非公网）

脚本：`scripts/smoke-v2.ps1 -Port 3114`；输入：临时移开 `.env` 强制离线降级（结束后自动恢复），全程未读取/改动凭据内容。
真实输出：`docs/local-smoke-output.txt` — `PASS=52 FAIL=0`，`ALL LOCAL SMOKE CHECKS PASSED`。

| 检查项 | 本地结果 |
| --- | --- |
| 1 健康检查 | `PASS` — `db=MEMORY` 有界降级，`/health` 无凭据 |
| 2 能力状态 | `PASS` — `maas=LOCAL_RULE`、`mail=DRY_RUN`，capabilities 无凭据 |
| 3 看板四视图 | `PASS` — `/`、`/radar`、`/subscriptions`、`/deliveries` 单端口 SPA 回退 |
| 4 一键采集 | `PASS` — Fixture 采集入库 3 条，HIGH 列表非空 |
| 5 邮件预览 | `PASS` — 未验证订阅 0 投递 → 本人确认链接生效 → 测试简报 `DRY_RUN`、HTML 无 script、无凭据 |
| 6 生态问答 | `PASS` — `generationMode=LOCAL_RULE`，回答含引用来源 |
| 7 调度接口 | `PASS` — 状态可读、手动触发 `triggered=true` |
| 8 安全配置 | `PASS`（静态核验）— Compose 凭据字段全为环境变量占位符，无行内明文；**云控制台安全组截图仍待真实上云后补** |

> 上述为本地离线验证，**不构成公网部署证据**；公网 8 项检查状态保持不变，待 P-06 执行后回填。

---

## 6. 部署结果回填表（待填，当前留空）

> 以下字段部署后如实填写；未获得的字段保持 `N/A`，禁止编造。

| 字段 | 值 |
| --- | --- |
| 应用名 | `huawei-pulse`（计划） |
| 区域 | `cn-north-4`（计划） |
| ECS 规格 / ID | N/A |
| EIP | N/A |
| 部署时间 | N/A |
| 健康检查 URL / 结果 | N/A |
| 冒烟通过项 | N/A |
| 资源清理时间 | N/A |

---

## 7. 收尾要求

- 演示结束后用 auto-deploy skill 销毁 ECS / EIP，停止计费，并回填清理时间。
- 所有截图先脱敏：不出现 AK/SK、数据库密码、MAAS_API_KEY、邮箱授权码、完整连接串。
- 未完成项保持 `未执行` / `N/A`，禁止用本地单端口结果冒充公网部署结果。
