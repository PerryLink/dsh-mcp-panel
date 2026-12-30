# dsh-mcp-panel

[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-mcp-panel?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel?ref=badge)

**把 MCP 服务器的增删改和工具试用收进一个设置页——状态诚实、写入可逆。**
*MCP management console for DeepSeek Harness: live manager status, Settings-backed config.servers CRUD, OAuth actions, health diagnostics, and an isolated tool trial console.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0`（已验证 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · 社区插件，与 DeepSeek 官方无关 · 简体中文 | [English](README-en.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**53,336**（2026-08-14 至 2026-12-21，[官方 API 核验](https://api.npmjs.org/downloads/point/2026-08-14:2026-12-21/dsh-mcp-panel)；npm 官方口径，含 CI/镜像/爬虫）
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile web add dsh-mcp-panel
```

![dsh-mcp-panel 真实截图：DSH Web GUI 的插件 → MCP 页，展示官方 MCP manager 持有的 c2-demo 服务器已连接并列出 2 个工具与只读提示](docs/assets/dsh-mcp-panel-hero-real.png)


### 装完后第一句试试

> 运行 `/mcp` 查看已配置 MCP 服务器的实时连接状态，或用 `/mcp <server> health` 获取自愈诊断建议。

## 简介

官方 `@deepseek-ai/dsh-mcp-manager`（0.3 标准 profile）与 `@deepseek-ai/dsh-mcp-client`（旧独立行）是唯一的 MCP 桥接层。`dsh-mcp-panel` 构建在其上，提供面向人眼的控制台与 `/mcp` 诊断命令：优先从 `ctx.mcpManager` 读取实时连接状态与 `mcp-manager/status` 流，支持经官方 **Settings** 编辑 `config.servers`、发起 OAuth 授权/退出、浏览只读 Resources，以及通过官方 `ctx.tools.execute()` 管线试用工具；自 `0.8.0` 起新增 MCP Apps（`SEP-1865` / `ui://`）能力探测。

![dsh-mcp-panel 真实 UI 动图：在 DSH Web GUI 的插件 → MCP 面板展开官方 manager 服务器并查看 2 Tools 工具清单](docs/assets/dsh-mcp-panel-demo-real.gif)

> **说明：** 两类配置写入（manager Settings 与旧 client 行 patch）均默认关闭（`writeEnabled: false`、`allowUnattendedWrites: false`）；只读观测、健康诊断与旧片段复制开箱可用。本插件的密钥引用走 DSH 原生 `credentials` 服务（`${credential:REF}`），与 PerryLink 连接器家族的 `dsh-keyseam`（`perrylinkSecret`）相互独立；另请注意本仓为 `PerryLink/dsh-mcp-panel`（非第三方同名包）。

## 快速上手

```sh
# 1. 安装（三选一；将 web 替换为 desktop 可装入桌面端）
dsh plugin --profile web add dsh-mcp-panel
# 或 git 通道：dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
# 或 tarball：dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz

# 2. 验证 profile 行已挂载（macOS / Linux）
dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
# Windows (PowerShell)
dsh --profile web --dump-config | Select-String 'id: mcp-panel' -Context 0,3
```

打开 **插件 → MCP** 页面，或直接运行 `/mcp`：

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything restart
/mcp everything call echo '{"message": "hi"}'
```

> **提示：** 也可在 DSH Desktop 内置市场中添加目录源 `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` 后浏览安装。卸载时执行 `dsh plugin --profile web remove dsh-mcp-panel` 并用 `dsh --profile web --dump-config` 确认无残留。

### 权限、外联与成本速览

| 项目 | 说明 |
|---|---|
| **本地权限** | `network:outbound`、`native-code:none`；仅读写官方 `ctx.mcpManager` / Settings 配置面或旧 client 行的追加 patch（写入默认关闭） |
| **模型与上下文** | 不注册常驻模型工具、不注入系统提示词；Resources 浏览与工具试用结果仅面板可见，永不进入模型上下文 |
| **外部调用与费用** | `Free`；仅与用户已配置的 MCP 服务器及官方 OAuth/manager 端点通信，零遥测 |
| **卸载命令** | `dsh plugin --profile web remove dsh-mcp-panel` |

## 核心能力

- **实时状态与健康诊断**：按 server 展示 transport、目标、工具数、连接阶段（connecting / connected / waiting-credentials / waiting-authorization / failed / disabled）、重连计数与有界连接历史；`/mcp <server> health` 自动派生自愈建议（ENOENT、ECONNREFUSED、超时、401/403/404、DNS、限流等）。
- **Manager 原生 CRUD 与旧行兼容**：对 `config.servers` 的增删改启停走官方 Settings，支持 OAuth、startup/close/reconnect 延迟、preview token 与 revision 冲突检测；旧 `dsh-mcp-client` 行支持追加型 patch 片段复制或可逆写入（自动备份 + loader 复验 + 失败回滚）。
- **OAuth 与凭据引用**：对 manager OAuth server 一键发起、取消或退出授权；env/header 支持 `${credential:REF}`，经官方 credentials 服务保存值，界面仅展示引用名或 `***`。
- **Schema 感知工具试用台**：在设置页或 `/mcp <server> call <tool> [json]` 中经官方 `ctx.tools.execute()` 管线试用调用，完整触发宿主权限策略与审批链，支持示例参数填充与上下文成本提示。
- **推荐目录与配置导入导出**：内置常用社区 MCP server 目录（支持 `catalogEntries` 覆盖）；提供 `exportConfigs()`、`importPreview()` 与 `importManagerPreview()`。

## 工作原理

![dsh-mcp-panel 结构图：左侧读取通道采集 loader、工具注册表与 manager 实时状态并脱敏输出至 /mcp 与插件页；右侧写入通道分别走官方 Settings 与旧行追加补丁，经审批、备份与 loader 复验回放](docs/assets/dsh-mcp-panel-flow-v5-light.svg)

数据源严格按优先级回退：先读官方 `ctx.mcpManager`（含 `config.servers`、插件注册项及 `mcp-manager/status` 实时流），仅在无 manager 的旧 profile 下回退到独立 `@deepseek-ai/dsh-mcp-client` 行与 `mcp/status` seam。空态会明确区分「未配置服务器」与「manager 已挂载但接口不可读」。

| 场景 | 手写 `cordis.yml` | `dsh-mcp-panel` 控制台 |
|---|---|---|
| 添加/修改服务器 | 手改 YAML 并核对缩进 | manager 走 Settings 表单（保留未改密钥）；旧行生成可复制/可逆写入的 patch 片段 |
| 排查连接故障 | 手工 grep 日志 | 实时徽章 + 等待原因 + 重连计数 + `/mcp <server> health` 自愈建议 |
| 试用工具 | 借模型上下文触发 | 隔离试用台直连官方 `ctx.tools.execute()`，结果不污染模型上下文 |
| 误操作恢复 | 手动回滚文件 | manager 受 revision 冲突校验；旧行保留 `backupCount` 份时间戳备份并自动回滚 |

## 命令、工具与界面

### 表面清单

| 表面 | 类型 | 说明 |
|---|---|---|
| `/mcp` | 命令 | 每 server 一行状态摘要；模型可读、会话日志可重建 |
| `/mcp <server> tools` | 命令 | 列出模型可见的 `mcp__*` 工具名与描述 |
| `/mcp <server> health` | 命令 | 由脱敏错误文本派生的自愈建议 |
| `/mcp <server> disable` / `enable` | 命令 | 停用或重新启用指定 server 行 |
| `/mcp <server> restart` | 命令 | 重启 manager-owned server |
| `/mcp <server> probe` | 命令 | 后台任务连通性探测（manager / streamable-http / stdio） |
| `/mcp <server> call <tool> [json]` | 命令 | 经官方工具管线试用调用 |
| `mcp_probe` | 工具 | 可选后台连通性探测工具（`probeEnabled` 控制） |
| **插件 → MCP** | Web UI | 状态卡片、CRUD、OAuth、批量探测/重启、Resources 浏览与工具试用台 |
| `mcpPanel` | Typert Remote | 快照、manager/patch 预览与写入、OAuth 与凭据服务 |

### 调用示例

输入 `/mcp github tools` 输出：

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

未知服务器失败分支 `/mcp nope tools` 输出：

```text
Unknown MCP server "nope" (configured: github)
```

## 配置

所有配置项均为 Schemastery `Config` 字段（可在 `cordis.patch.yml` 中覆盖）。以下为最常用的 7 项，全部 **16 个配置键**与完整 `cordis.patch.yml` 示例见 [完整配置参考](docs/configuration.md)。

| 键 | 默认值 | 含义 |
|---|---|---|
| `probeEnabled` | `true` | 注册 `mcp_probe` 后台任务工具（结果仅面板可见） |
| `probeTimeoutMs` | `10000` | 单次探测超时（ms） |
| `outputLanguage` | `en` | `/mcp` 输出语言：`en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | 写入总开关：manager Settings、旧 patch、OAuth 开始/退出与凭据保存均须显式开启 |
| `allowUnattendedWrites` | `false` | 无运行中 agent 时（设置页）是否允许写入；`true` 表示信任同页代码 |
| `writeVerifyEnabled` | `true` | 每次写入在报成功前对照 loader 重放状态复验 |
| `backupCount` | `5` | 每次写入保留的 `cordis.patch.yml` 备份份数 |

## 安全边界、权限与已知限制

- **适用范围**：适合希望在 DSH Web GUI / 命令面集中观测 MCP 连接健康、通过 Settings 安全增删改服务器、管理 OAuth 并隔离试用工具的用户。
- **不适用边界（Non-goals）**：不取代官方 MCP client/manager 传输与协议实现；不包装工具注册表或绕过宿主审批策略；不主动暴露明文密钥。
- **写入信任模型**：`writeEnabled` 默认 `false`；有运行中 agent 时强制走 `ctx.approval.request` 且仅接受 `allowed-once`。preview token 用于绑定预览与提交、防止并发错写，但不替代人类确认。
- **脱敏与隐私**：URL 查询凭据、userinfo 密码、header 值、Bearer token 与 JWT 在渲染前一律打码；配置与快照只显示 key、引用名或 `***`。详见 [PRIVACY.md](PRIVACY.md) 与 [SECURITY.md](SECURITY.md)。
- **已知限制**：MCP prompt 模板与资源订阅待官方桥接；进程退出码与 stderr 尾部在官方暴露前如实标为*待官方支持*；manager 自有行与插件注册项保持只读；若目标行位于 `$DSH_HOME/cordis.patch.yml` 超出 profile 层补丁范围，旧行写入会自动回滚并报失败。

## 兼容性

| 维度 | 说明 |
|---|---|
| **宿主版本** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（已于 `v0.4.0-rc.1` 验证，保留 0.2 独立 client 行回退路径；详见 [docs/compatibility.md](docs/compatibility.md)） |
| **Node.js** | `^24.22.3 || >=26.13.1`（宿主标准运行线 `^24.22.3 \|\| >=26.13.1`） |
| **运行平台** | Web GUI（Host + 浏览器双面）；插件页覆盖 8 种宿主语言，`/mcp` 支持 5 种输出语言 |
| **模型兼容** | 任意模型（面板内容永不进入模型上下文；仅 `/mcp` 输出对模型可见） |

## 扩展与进阶

- **Resources 与 Prompts**：自动探测上游 `@deepseek-ai/dsh-mcp-resources` 桥接的 `list_mcp_resources`、`list_mcp_resource_templates` 与 `read_mcp_resource`，在每个 server 卡片提供只读浏览；结果不进入模型上下文。Prompts 与资源订阅待官方支持。
- **Trust Suite 协同**：本插件作为 MCP 可见性与控制面，与 [dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules)、[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)、[dsh-audit-log](https://github.com/PerryLink/dsh-audit-log) 及 [dsh-review-inbox](https://github.com/PerryLink/dsh-review-inbox) 互不依赖、按需组合，所有 MCP 工具调用均走宿主统一审批链。

## FAQ

1. **连接状态是实时的吗？未观测到时显示什么？**
   0.3 标准 profile 通过 `ctx.mcpManager` 与 `mcp-manager/status` 实时更新；未观测到的字段如实显示 `unknown` / `—` 并标注 `statusSource: 'derived'`，绝不伪造状态。
2. **控制台会直接改坏 `cordis.patch.yml` 吗？**
   manager 条目写入走官方 Settings `config.servers` 并带 revision 冲突检查；旧行仅追加补丁、自动保留 `backupCount` 份备份并在 loader 复验失败时自动回滚。
3. **面板里的试用结果和密钥会泄露给模型吗？**
   不会。面板视图、Resources 浏览与工具试用台输出永不注入模型上下文；密钥仅提交给宿主官方 credentials 服务，快照与错误均已打码。
4. **它会替换或干扰官方 `mcp-client` 吗？**
   不会。传输连接、工具同步与 OAuth 协议全部留在官方 manager/client 中，本插件只读状态与配置面并调用官方 API。

## 生态与互操作

- 社区分发与文档：[Gitee 镜像](https://gitee.com/perrylink/dsh-mcp-panel) · [dshfind 插件页](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel) · [DSH Market](https://dsh.market/) · [生态实测知识库](https://perrylink.github.io/dsh-plugin-guide/)
- PerryLink 全部 99 个插件目录见 [插件家族列表](docs/family.md)。
- 致谢：[@PerryLink](https://github.com/PerryLink)（创建与维护）、[@xiaoyuyu6420](https://github.com/xiaoyuyu6420)（PR #5 client 构建依赖诊断）、[@feiler0](https://github.com/feiler0)（PR #7/#15 stdio MCP 握手探测）。

## 开发与许可证

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run check:readmes && pnpm pack
```

- 真实 Web profile 冒烟：`DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs`
- 本地发布门禁：`node scripts/release.mjs <x.y.z>`

<!-- automd:footer -->
参见 [CONTRIBUTING](CONTRIBUTING.md)、[SECURITY](SECURITY.md)、[PRIVACY](PRIVACY.md) 与 [CHANGELOG](CHANGELOG.md)。基于 [Apache-2.0](LICENSE) 协议开源。
<!-- /automd:footer -->
