# 文档导航（docs/）

本目录收录 HuaweiPulse Agent 的架构设计、评测报告、部署预案及研发过程留痕。为便于评审与开发者快速查阅，文档按性质分为三类，并对部分早期阶段文档的口径差异作透明说明。

---

## 一、核心技术与评测文档（推荐优先阅读）

| 文档 | 内容说明 | 时效与口径说明 |
| --- | --- | --- |
| [`evaluation-report.md`](./evaluation-report.md) | 华为云 MaaS vs `LOCAL_RULE` 真实 A/B 评测报告 | 2026-12-07 真实执行；12 条人工构造冻结评测集，MaaS 12/12 成功、回退 0 次、平均延迟 6858.0 ms |
| [`evaluation-baseline-offline.md`](./evaluation-baseline-offline.md) | 本地规则离线评测基线（`MAAS_PROVIDER_TYPE=NONE`） | 零网络请求基线对照，12/12 通过，显式标注 `LOCAL_RULE` |
| [`architecture-and-dev-plan.md`](./architecture-and-dev-plan.md) | 项目初始完整架构与分阶段开发蓝图 | 初始规划文档；最新实现已新增「订阅门户」「邮箱所有权验证」「调度中心」，以源码与根 [`README.md`](../README.md) 为准 |
| [`../skills/huawei-pulse-watcher/SKILL.md`](../skills/huawei-pulse-watcher/SKILL.md) | 内置 Agent Skill 使用规范与 CLI 命令速查 | 与最新 API 契约一致，CLI 零第三方依赖 |
| [`../AGENTS.md`](../AGENTS.md) | 仓库最高执行规范（技术栈、四层架构、迁移与安全红线） | 全程有效 |

---

## 二、部署预置与资源联调说明

| 文档 | 内容说明 | 当前真实状态 |
| --- | --- | --- |
| [`huaweicloud-deploy-evidence.md`](./huaweicloud-deploy-evidence.md) | 本地单端口运行证据与后续云上部署检查清单 | 如实记录：本地单端口构建已验证，**华为云 ECS 尚未开通、公网部署未执行** |
| [`huaweicloud-rds-redis-setup.md`](./huaweicloud-rds-redis-setup.md) | 数据库、Redis、MaaS 与 SMTP 环境变量联调记录 | 过程记录：**华为云 RDS 与 DCS 尚未开通**，代码中保持兼容设计与默认降级 |

---

## 三、研发过程留痕与历史阶段归档

以下文档用于保留华为云码道（CodeArts 代码智能体）分阶段开发、缺陷收敛及备赛核对的原始过程记录；其中部分数字与界面描述为历史阶段快照，**最新实现请以源码和根 [`README.md`](../README.md) 为准**：

| 文档 | 用途 | 历史快照口径差异说明 |
| --- | --- | --- |
| [`codearts-evidence.md`](./codearts-evidence.md) | 5 个典型缺陷收敛实录与联调日志 | 文中 `16 files / 89 tests` 与“四视图”为早期阶段记录；最新代码已增至 **17 个测试文件 / 99 项测试** 与「订阅门户 + 运营五视图」 |
| [`codearts-handoff-guide.md`](./codearts-handoff-guide.md) | P-01 ~ P-06 分阶段交付指令历史文档 | 早期规划与研发交接指令存档 |
| [`handoff-fixture-cleanup.md`](./handoff-fixture-cleanup.md) | 缺陷修复过程记录（`003_disable_fixture.sql` 清理假链接） | 已在迁移 003 中落地，保留作缺陷溯源 |
| [`handoff-mail-and-redis-removal.md`](./handoff-mail-and-redis-removal.md) | 邮箱联调与 Redis 默认禁用降级取舍记录 | 保留作架构取舍溯源 |
| [`competition-readiness.md`](./competition-readiness.md) | 备赛阶段核查清单 | 阶段性自检记录 |
| [`competition-work-info-draft.md`](./competition-work-info-draft.md) | 作品文字介绍草稿（不含个人信息） | 阶段性文字底稿；开源仓库现已统一为 `Aric-byte/ict-cloud` |

---

## 四、截图资源目录（`docs/images/`）

- `01-portal-home.png`：订阅门户首页
- `02-radar-dashboard.png`：运营工作台 · 动态雷达看板（含次轮 43 条去重横幅与 `LOCAL_RULE` 标识）
- `03-subscriptions-verified.png`：运营工作台 · 精准订阅管理（启用中 / 待邮箱确认双状态）
- `04-scheduler-center.png`：运营工作台 · 定时推送调度中心（`0 9 * * *`）
- `05-subscription-confirmed.png`：邮箱所有权验证通过确认页
