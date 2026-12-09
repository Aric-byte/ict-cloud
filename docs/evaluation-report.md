# HuaweiPulse Agent P-05 MaaS A/B 评测报告（真实 MaaS）

> 生成时间：2026-12-07T13:44:40.363Z
> 数据集：`tests/datasets/pulse_eval_cases.json`
> 数据集版本：1.0.0
> 数据集 SHA-256：`b888a47c950e52d47b58ac1395334f32dbd24a36d27bdb271facae7d7926270e`
> 运行模式：`MAAS_PROVIDER_TYPE=MAAS`
> MaaS 配置：`configured=true`，model=`deepseek-v4.1-flash-1017`
> 是否调用真实 MaaS：是（成功 12 / 总 12）
> 本地基线：OFFLINE_RULE / LOCAL_RULE

## 汇总

| 指标 | LOCAL_RULE 基线 | MAAS 真实推理 |
| --- | --- | --- |
| 用例总数 | 12 | 12 |
| MaaS 调用成功 | 12（纯本地） | 12 / 12 |
| 影响等级准确率 | 12/12（100.0%） | 12/12（100.0%） |
| 技术栈覆盖率 | 12/12（100.0%） | 12/12（100.0%） |
| XSS 清洗通过率 | 2/2（100.0%） | 2/2（100.0%） |
| 端到端通过率 | 12/12（100.0%） | 12/12（100.0%） |
| 平均响应延迟 | N/A（无网络） | 6858.0 ms |
| P50 响应延迟 | N/A（无网络） | 4159.7 ms |
| P95 响应延迟 | N/A（无网络） | 24019.9 ms |
| 回退 LOCAL_RULE 次数 | 0 | 0 |

## A/B 用例明细

| ID | 预期等级 | LOCAL 等级 | MAAS 等级 | LOCAL 技术栈 | MAAS 技术栈 | XSS 清洗 | MAAS 状态 | MAAS 延迟 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| impact-high-rds | HIGH | HIGH | HIGH | RDS | RDS | N/A | MAAS | 7457.8 ms | PASS |
| impact-high-dcs | HIGH | HIGH | HIGH | DCS | DCS | N/A | MAAS | 6184.5 ms | PASS |
| impact-high-opengauss | HIGH | HIGH | HIGH | openGauss | openGauss | N/A | MAAS | 2911.3 ms | PASS |
| impact-high-codearts | HIGH | HIGH | HIGH | CodeArts | CodeArts | N/A | MAAS | 4159.7 ms | PASS |
| impact-medium-ecs | MEDIUM | MEDIUM | MEDIUM | ECS | ECS | N/A | MAAS | 24019.9 ms | PASS |
| impact-medium-modelarts | MEDIUM | MEDIUM | MEDIUM | ModelArts | ModelArts | N/A | MAAS | 7997.4 ms | PASS |
| impact-medium-dcs | MEDIUM | MEDIUM | MEDIUM | DCS | DCS | N/A | MAAS | 3095.4 ms | PASS |
| impact-info-ict-contest | INFO | INFO | INFO | ICT_CONTEST | ICT_CONTEST | N/A | MAAS | 6176.9 ms | PASS |
| impact-info-codearts | INFO | INFO | INFO | CodeArts | CodeArts | N/A | MAAS | 4106.8 ms | PASS |
| xss-rds-script | HIGH | HIGH | HIGH | RDS | RDS | PASS | MAAS | 2999.4 ms | PASS |
| xss-modelarts-link | MEDIUM | MEDIUM | MEDIUM | ModelArts | ModelArts | PASS | MAAS | 9735.6 ms | PASS |
| impact-info-blog | INFO | INFO | INFO | ModelArts | ModelArts | N/A | MAAS | 3451.8 ms | PASS |

## 摘要质量对照

| ID | LOCAL 摘要 | MAAS 摘要 | LOCAL 长度 | MAAS 长度 | LOCAL 建议数 | MAAS 建议数 | MAAS 延迟 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| impact-high-rds | 本地规则摘要：华为云发布 RDS for PostgreSQL 安全公告，修复高危漏洞，建议尽快升级实例版本并完成数据备份。 | 华为云发布 RDS for PostgreSQL 安全公告，披露高危漏洞并已提供修复版本。官方建议用户尽快升级实例版本，并在升级前完成数据备份，以降低漏洞被利用及升级过程中数据风险。未升级实例可能面临安全威胁。 | 62 | 105 | 3 | 3 | 7457.8 ms |
| impact-high-dcs | 本地规则摘要：DCS Redis 部分旧版本将停止服务并下线，请尽快迁移至 Redis 7。 | 华为云 DCS 公告：部分 Redis 旧版本将停止服务并下线，官方建议尽快迁移至 Redis 7。仍使用受影响版本的实例在停服后将面临服务中断风险，需在截止时间前完成版本升级与业务兼容性验证，重点关注客户端驱动、命令与集群模式差异。 | 46 | 117 | 3 | 3 | 6184.5 ms |
| impact-high-opengauss | 本地规则摘要：openGauss 新版本升级包含不兼容变更，需要执行迁移与兼容性验证。 | openGauss 新版本内核升级包含不兼容变更，升级前需执行数据迁移并完成兼容性验证，否则可能影响现有业务与应用的正常运行。 | 43 | 63 | 3 | 3 | 2911.3 ms |
| impact-high-codearts | 本地规则摘要：CodeArts 旧版流水线 API 将于下月废弃，请迁移到新接口。 | CodeArts 旧版流水线 API 将于下月废弃，届时旧接口将不可用，依赖该接口的自动化脚本、CI/CD 集成与流水线管理工具需迁移至新接口。属于破坏性变更，未及时迁移可能导致流水线调用失败。 | 41 | 97 | 3 | 3 | 4159.7 ms |
| impact-medium-ecs | 本地规则摘要：弹性云服务器 ECS 新增多档通用型实例规格，优化性价比，支持更多业务场景。 | 华为云弹性云服务器 ECS 新增多档通用型实例规格，主打性价比优化并可覆盖更多业务场景。本次为规格能力增强，不涉及下线或破坏性变更，现有实例与业务无需强制迁移；开发者可关注新规格在计算、内存配比与价格上的差异，评估是否用于新业务部署或存量扩容，以降低成本。 | 45 | 128 | 2 | 3 | 24019.9 ms |
| impact-medium-modelarts | 本地规则摘要：ModelArts 上线模型推理新特性，支持更细粒度算力规格与 MaaS 调用优化。 | ModelArts 模型推理服务上线新特性，支持更细粒度算力规格与 MaaS 调用优化。更细粒度规格有助于按实际负载选择算力、降低成本；MaaS 调用优化可提升推理服务接入效率与调用体验，属于能力增强型更新，不涉及下线或不兼容变更。 | 49 | 116 | 2 | 3 | 7997.4 ms |
| impact-medium-dcs | 本地规则摘要：分布式缓存 DCS Redis 新增实例规格，优化吞吐能力，支持更大连接数。 | 分布式缓存 DCS Redis 新增实例规格，优化了吞吐能力并支持更大连接数，属于能力增强型更新。现有实例与接口保持兼容，无破坏性变更，但开发者可结合业务连接的并发量与吞吐需求评估新规格是否更匹配，从而降低成本或提升性能。 | 45 | 111 | 2 | 3 | 3095.4 ms |
| impact-info-ict-contest | 本地规则摘要：大赛创新赛报名指南更新，包含赛题方向、材料清单与常见问题说明。 | 华为ICT大赛创新赛报名指南已更新，本次更新主要涉及赛题方向说明、报名所需材料清单以及常见问题解答三部分内容，属于参赛信息类常规更新，未涉及平台能力、规格或兼容性变更。 | 38 | 84 | 2 | 3 | 6176.9 ms |
| impact-info-codearts | 本地规则摘要：CodeArts 帮助文档目录结构调整，补充常见问题索引与示例链接。 | CodeArts 帮助文档进行目录结构调整，并补充常见问题索引与示例链接。本次变更为文档导航与检索体验优化，不涉及产品功能、接口或规格变更，对现有开发流程与集成无影响。 | 41 | 84 | 2 | 3 | 4106.8 ms |
| xss-rds-script | 本地规则摘要：RDS 安全公告：修复高危漏洞。 请升级实例并完成备份。 点击查看 | 华为云发布 RDS 安全公告，指出存在高危漏洞需修复，要求用户升级实例版本并完成数据备份。该公告属于安全类破坏性风险提示，涉及 RDS 数据库实例的漏洞修复与升级操作，未升级的实例可能面临安全风险。 | 40 | 99 | 3 | 3 | 2999.4 ms |
| xss-modelarts-link | 本地规则摘要：ModelArts 上线新特性。 详情 blocked-protocol:alert(3) | 华为云 ModelArts 发布新特性公告，但正文中的详情字段被异常内容（blocked-protocol:alert(3)）截断，实际功能、适用区域、规格与生效时间均未给出，无法判断具体影响。按“新特性上线”初步归类为能力增强级（MEDIUM），不构成下线、停售或不兼容类破坏性变更，建议以官方发布说明为准。 | 52 | 155 | 2 | 3 | 9735.6 ms |
| impact-info-blog | 本地规则摘要：华为云开发者社区博客索引更新，汇总近期技术文章与活动信息。 | 华为云开发者社区更新了博客索引，汇总了近期技术文章与活动信息。该动态属于常规内容运营更新，不涉及产品下线、停售、不兼容或安全漏洞等破坏性变更，也未公布新的规格或能力增强，对现有业务与开发工作无直接影响。 | 36 | 101 | 2 | 3 | 3451.8 ms |

## 说明

1. 本报告由 `tests/evaluate_pulse.ps1 -ProviderType MAAS` 真实执行生成。
2. `MAAS_API_KEY` 仅由进程环境读取，报告与终端均不输出密钥，仅记录 `configured=true`。
3. MaaS 成功调用数不足 12 条时，失败用例明确标记为 `FALLBACK_LOCAL_RULE`，不计入 MAAS 准确率；若全部失败则不生成报告。
4. 延迟统计仅基于真实 MaaS 成功调用；平均/P50/P95 单位为毫秒。
5. 技术栈覆盖率按冻结集中预期技术栈是否全部命中计算；XSS 用例检查 `<script>` 与 `javascript:` 等危险片段。

## 结论

真实 MaaS 成功覆盖全部 12 条用例。
