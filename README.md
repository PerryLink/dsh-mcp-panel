<div align="center">

<a href="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png"><img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png" width="100%" alt="dsh-mcp-panel 真实截图：DSH Web GUI 的 插件 → MCP 页——c2-demo 服务器 Connected、2 Tools；展开后显示 Source: MCP manager、状态字段、stdio 目标与工具清单"></a>

*真实截图（2026-12-13，DSH Web GUI 1440×900）：由真实运行的 dsh-mcp-panel 渲染，服务器来自官方 MCP manager。此前的双主题示意 hero 仍保留在 `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp`。*

# dsh-mcp-panel

当前版本 `0.7.4`。

**把 MCP 服务器的增删改和工具试用收进一个设置页——状态诚实、写入可逆。**

官方 DeepSeek Harness MCP client 的管理控制台：不用再手改 YAML，在 **插件 → MCP** 里查看实时状态、增删改服务器、管理 OAuth、看健康诊断、试用工具调用。

最近一次核验：DeepSeek Harness `dsh-v0.3.0-rc.4`（2026-12-18）。

[安装](#三步上手) · [配置](#配置) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.2%20%3C0.4.0-4B67B4?style=flat-square&labelColor=2B3245)](#兼容性)
[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%5E24.22%20%7C%7C%20%3E%3D26.13-339933?style=flat-square&labelColor=2B3245)](#兼容性)

[![Stars](https://img.shields.io/github/stars/PerryLink/dsh-mcp-panel?style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/stargazers)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-mcp-panel?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel?ref=badge)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/PerryLink/dsh-mcp-panel/badge)](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel)
[![DSH Market](https://img.shields.io/badge/DSH_Market-listed-4B67B4?style=flat-square&labelColor=2B3245)](https://dsh.market/)
[![Gitee](https://img.shields.io/badge/Gitee-mirror-C71D23?style=flat-square&labelColor=2B3245&logo=gitee)](https://gitee.com/perrylink/dsh-mcp-panel)

```sh
dsh plugin --profile <name> add dsh-mcp-panel
```

</div>

<sub>PerryLink 维护的官方仓库：<https://github.com/PerryLink/dsh-mcp-panel>（Gitee 为镜像）。社区插件，与 DeepSeek 官方无关。</sub>

## 它是什么

![dsh-mcp-panel：真实 UI 动图（DSH Web GUI 的 Plugins → MCP 面板）](https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-demo-real.gif)

*真实 UI 动图（非合成）：DSH Web GUI 的 Plugins → MCP 面板实拍——展开官方 MCP manager 持有的 `c2-demo` 服务器，显示 `2 Tools` 与工具清单（2026-12-13，960×540，10 fps，7.7 秒；截图早于 0.7 的写入/OAuth 控件）。*

官方 MCP client 是桥接层：每个 MCP 服务器一行 `@deepseek-ai/dsh-mcp-client`（独立行）或官方 manager 的一个 `config.servers` 条目，由它连接传输、同步工具、注册 `mcp__<server>__<tool>`。0.3 标准 web/SDK profile 由 `@deepseek-ai/dsh-mcp-manager` 持有一组服务器（`config.servers` 与插件注册），因此 `dsh-mcp-panel` 优先从 `ctx.mcpManager` 读取服务器清单与连接状态，并订阅 `mcp-manager/status` 实时更新；只有没有 manager 的旧 profile 才回退到独立 `dsh-mcp-client` 行。manager 条目的增删改写入官方 **Settings** 的 `config.servers` 路径（可按 revision 绑定预览 token、启用/停用、真实删除）；旧 client 行仍走 `cordis.patch.yml` 的追加片段。两类写入都**默认关闭**（`writeEnabled: false`），显式开启后仍有过期/单次 token 与 owner-only 检查；旧 patch 写入还会走 consent gate、备份、loader 复验与失败回滚。传输与协议仍由官方实现，本插件只操作官方配置与状态面。

面板给的是运行时视图：每个 server 的 transport、目标、工具数、连接状态、等待/失败原因、OAuth 授权状态、最近错误、重连计数与有界连接历史，加上健康诊断、Resources 浏览、schema 感知的工具试用台与凭据模板助手。manager 条目的编辑走官方 Settings；manager 自己的行与插件注册服务器保持只读，由对应 owner 管理。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%" alt="dsh-mcp-panel 结构图：左侧读取通道从 loader、工具注册表与 manager 实时状态采集事实，聚合打码成快照后输出到 /mcp 与插件页；右侧写入通道对 manager 条目使用官方 Settings，对旧 client 行生成只追加片段，经审批、备份与复验；顶部回程把落盘配置经 loader 重放回 mcp-client/manager 实例">
</picture>

## 三步上手

1. **安装**（三选一）：

   ```sh
   # git 通道（最新 main；等价于 git+https://github.com/PerryLink/dsh-mcp-panel.git）
   dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
   # npm 通道（已发布版本）
   dsh plugin --profile web add dsh-mcp-panel
   # tarball 通道：本仓库 pnpm pack 后
   dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz
   ```

   git 通道的 `prepare` 脚本只用生产依赖构建（`typescript` 与 `tsdown` 特意放在 `dependencies`）。

2. **重启并确认 profile 行已挂载**：

   ```sh
   dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
   ```

   各配置项默认即可用；`cordis.patch.yml` 逐键内联注释，下文配置表列出全部键。

3. **打开面板或直接跑命令**：

   打开 **插件 → MCP**，或运行：

   ```text
   /mcp
   /mcp everything tools
   /mcp everything health
   /mcp everything probe
   /mcp everything restart
   /mcp everything call echo '{"message": "hi"}'
   ```

**卸载**：从 `cordis.patch.yml` 移除 `mcp-panel` 行（web 面板热重载），从 profile 的 `node_modules` 删除本包，并用 `dsh web --dump-config` 确认没有残留的 `mcp-panel` 行。

<details>
<summary>从 DSH Desktop 市场安装</summary>

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

</details>

## 核心能力

`dsh-mcp-panel` 是官方 MCP client 之上的体验层：官方 manager 的实时视图、Settings 原生配置写入、旧行可逆 patch 写入，以及 schema 感知的工具试用。

- **`/mcp` 命令** —— 每 server 一行：transport、目标、工具数、连接状态（manager 优先；只有 manager 不可读时回退旧 `mcp/status` seam，未观测时如实显示 `unknown`）、最近错误、重连计数——模型可读、会话日志可重建、五种输出语言。
- **`/mcp <server> tools`** —— 模型可见的 `mcp__*` 工具名与描述。
- **`/mcp <server> health`** —— 派生自愈建议（ENOENT → 依赖缺失、ECONNREFUSED、超时、401/403/404、DNS、限流、重连耗尽…）；退出码 / stderr 尾部如实标注*待官方支持*。
- **`/mcp <server> disable` / `enable`** —— 不手改 profile patch，直接关掉或重新启用某个 server 行。
- **`/mcp <server> restart`** —— 对 manager-owned server 触发官方 manager restart。
- **`/mcp <server> probe`** —— 对该 server 做一次连通性探测（后台任务；manager、streamable-http、stdio 均可）。
- **`/mcp <server> call <tool> [json]`** —— 经**官方工具管线**（`ctx.tools.execute()`）试用调用；pre-execute 权限策略、审批、guard、post-execute 全部生效。
- **插件 → MCP 页** —— 状态卡片（徽章、诊断、OAuth、探测），加 server CRUD、工具试用台、状态历史、批量探测/重启与诊断摘要复制。
- **Manager 原生 CRUD** —— 对 `config.servers` 的 add/edit/enable/disable/remove 走官方 Settings，支持 OAuth、startup/close/reconnect 延迟、preview token 与 revision 冲突检测；manager 注册的 server 行保持只读。
- **on-demand 可见性** —— manager probe 报告但当前未加载的工具名会列在服务器卡片上；试用台还显示输出 schema 并保留最近调用历史。
- **旧 client 行 CRUD** —— 增删改表单 → 添加用 `insert`，编辑/删除用 id 定向覆盖（`- id:` + `name:` + `disabled:`/`config:`）→ 剪贴板复制，或显式开启写入后走 token 绑定 + consent gate 的写入（自动备份、loader 复验、失败回滚）。
- **OAuth 与凭据** —— manager OAuth server 可打开授权页、取消授权、退出授权；env/header 支持 `${credential:REF}`，面板可经官方 credentials 服务保存引用值（只显示引用名，不显示值）。
- **Resources 浏览** —— 经官方 `list_mcp_resources` / `list_mcp_resource_templates` / `read_mcp_resource` 工具只读列出资源、模板与 URI 读取（由上游 `@deepseek-ai/dsh-mcp-resources` 服务桥接）；结果只显示在本页、绝不进入模型上下文。
- **推荐服务器目录** —— 内置社区 MCP server 目录（filesystem、git、github、fetch、playwright…）；`catalogEntries` 可追加或覆盖条目，`catalogToConfigInput` 把一条目录项变成一键添加。
- **配置导入/导出** —— `exportConfigs()` 把 manager 条目与旧 server 行序列化为带版本号的 JSON 文档（`!!js` 行导出为 `null` 并附原因）；`importPreview()` 解析旧行片段，`importManagerPreview()` 生成 manager add 操作。
- **工具试用台** —— server → `mcp__*` 工具 → JSON 参数 → 规范 JSON 结果 + render 内容；显示输入 schema、可一键填充示例参数并显示上下文成本；按 `trialMaxResultChars` 截断；仅面板可见、永不进入模型上下文。
- **UI 多语言** —— 插件页字典覆盖宿主全部语言（zh、en、ja、es、fr、de、ru、pt）；`/mcp` 输出支持 en、zh、es、pt、hi。

### 命令与工具面

| 表面 | 类型 | 说明 |
|---|---|---|
| `/mcp` | command | 每 server 状态行；模型可读、日志可重建 |
| `/mcp <server> tools` | command | 模型可见的 `mcp__*` 工具名与描述 |
| `/mcp <server> health` | command | 由脱敏错误文本派生的自愈建议 |
| `/mcp <server> disable` / `enable` | command | 切换 profile patch 里某个 server 行 |
| `/mcp <server> restart` | command | 重启 manager-owned server |
| `/mcp <server> probe` | command | 一次连通性探测（后台任务；manager/streamable-http/stdio） |
| `/mcp <server> call <tool> [json]` | command | 经官方工具管线试用调用 |
| `mcp_probe` | tool | 可选连通性探测（后台任务；manager/streamable-http/stdio） |
| 插件 → MCP 页 | UI 槽位 | 状态卡片、manager/旧行 CRUD、OAuth、批量操作与工具试用台 |
| `mcpPanel` Typert Remote | service | 快照、manager/patch 预览与写入、OAuth 与凭据命令 |

### 示例

以下为插件真实入口；安装后调用一个即可。

**详细示例** —— 命令 `/mcp github tools`，输出：

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

*Observed from `plugins/dsh-mcp-panel/tests/command.spec.ts:99-110; renderer at src/command.ts:352-360`*

**失败分支** —— 输入：

```text
/mcp nope tools
```

输出：

```text
Unknown MCP server "nope" (configured: github)
```

*Observed from `plugins/dsh-mcp-panel/src/command.ts:104-105; plugins/dsh-mcp-panel/tests/command.spec.ts:152-157`*

**简短示例**：`/mcp <server> tools` · `/mcp <server> health`

## 架构：官方 client = 桥接，本插件 = 控制台

[`@deepseek-ai/dsh-mcp-manager`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-manager)（0.3 标准 profile）与 [`@deepseek-ai/dsh-mcp-client`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-client)（独立行/旧 profile）是**唯一的桥接层**：manager 持有 `config.servers`，客户端负责连接传输、同步工具并注册 `mcp__<server>__<tool>` 工具名。本插件从不取代它们——而是构建其上的**体验层**：

```text
                    ┌────────────────────────────────────────────┐
profile            │  cordis.yml / cordis.patch.yml             │
组合（manager 行   │   - id: mcp                                │
或旧 per-server     │     name: '@deepseek-ai/dsh-mcp-manager'    │
行）                │     config: { servers: { github: … } }      │
                    │   - id: mcp-github (旧 profile 回退)        │
                    │     name: '@deepseek-ai/dsh-mcp-client'     │
                    │     config: { serverName, transport, … }    │
                    │   - id: mcp-panel                           │
                    │     name: dsh-mcp-panel   ◄── 本插件        │
                    └───────────────┬────────────────────────────┘
                                    │
        ┌───────────────────────────┴───────────────────────────┐
        │                                                        │
   ┌────▼──────────────┐        ┌───────────────────────────┐    │
   │ @deepseek-ai/dsh- │        │ dsh-mcp-panel（控制台）    │    │
   │ mcp-manager/client│        │                           │    │
   │ • 传输连接        │        │ • /mcp 命令               │    │
   │ • 工具同步        │        │ • 插件 → MCP 页：         │    │
   │ • mcp__* 工具     │◄──────►│   CRUD、工具试用台        │    │
   │ • 状态/授权/探测  │ 状态   │ • 健康诊断                │    │
   └───────────────────┘        │ • 探测、能力一览          │    │
                                └───────────────────────────┘    │
```

数据源优先级：官方 MCP manager（`ctx.mcpManager`，含 `config.servers` 与插件注册，实时状态来自 `mcp-manager/status` 事件与 `watch` 流）→ 独立 `@deepseek-ai/dsh-mcp-client` 行（旧 profile 回退，其状态经 `mcp/status` 可观测 seam：事件 + `mcpStatus` 查询服务，按特性探测）。空态会区分「未配置任何服务器」与「manager 已组合但本面板读不到它的服务器 API」。工具注册表与 loader 仍用于工具清单与配置事实；manager 条目写入通过官方 Settings 的 `config.servers`，旧 client 行写入落在 profile patch 层。所有写入默认关闭，显式开启后仍受 owner-only、preview token 与（旧行）consent gate/备份/复验约束。传输与协议完全不动。

### 控制台 vs 手写 cordis.yml

| | 手写 cordis.yml | dsh-mcp-panel 控制台 |
|---|---|---|
| 添加服务器 | 改 YAML，注意缩进与引号 | manager：Settings 写入 `config.servers`；旧行：patch 片段 → **一键复制**或**写入**（默认关闭，开启后 token 绑定 + consent gate + 自动备份） |
| 修改服务器 | 改 YAML，重启/热重载 | manager：表单经官方 Settings 写入，保留未改动密钥；旧行：patch 片段/定向覆盖 |
| 删除服务器 | 删掉该行 | manager：从 `config.servers` 真实删除；旧行：追加 `- id:` + `disabled: true` 覆盖操作（可重新启用） |
| 查看状态 | 翻日志 | 徽章 + 等待/失败原因 + 重连次数 + 最近错误 + 有界状态历史，manager 实时流 |
| 试用工具 | 让模型调用 | 试用台 → 官方 `ctx.tools.execute()` 管线（权限与审批全程生效） |
| 排查故障 | grep 日志 | `/mcp <server> health` 派生自愈建议 |
| 误操作 | 手动回滚 | manager 写入受 Settings revision 冲突检查；旧行写入只追加、留时间戳备份；loader 未应用时自动回滚本次追加 |

manager 的正式路径是官方 Settings；旧 profile 的输出仍是 `cordis.patch.yml` 的词汇表——你手写的那几行，由它生成、预览并安全落地。

## 配置

所有可调项都是 Schemastery `Config` 字段（可从 cordis.yml 覆盖）。按 id 覆盖会替换整行——请重述所有需要的键。`cordis.patch.yml` 逐键内联注释。

最常用键：

| 键 | 默认值 | 含义 |
|---|---|---|
| `probeEnabled` | `true` | 注册 `mcp_probe` 后台任务工具（结果仅面板可见） |
| `probeTimeoutMs` | `10000` | 单次探测超时（ms） |
| `outputLanguage` | `en` | `/mcp` 输出语言：`en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | 总开关：manager Settings 写入、旧 patch 写入、OAuth 开始/退出、凭据保存都必须显式设为 `true`（只读查看与旧片段复制始终可用） |
| `allowUnattendedWrites` | `false` | 无运行中 agent 时（设置页）是否允许写入；`true` = 信任同页所有代码 |
| `writeVerifyEnabled` | `true` | 每次写入在报成功前对照 loader 重放后的状态复验 |
| `backupCount` | `5` | 每次写入保留的 `cordis.patch.yml` 备份数 |

<details>
<summary>完整配置表（16 个键）</summary>

| 键 | 默认值 | 含义 |
|---|---|---|
| `probeEnabled` | `true` | 注册 `mcp_probe` 后台任务工具（结果仅面板可见） |
| `probeTimeoutMs` | `10000` | 单次探测超时（ms） |
| `maxProbes` | `10` | 面板展示的探测记录数 |
| `refreshIntervalMs` | `0` | 建议的面板刷新间隔（ms）；`0` = 按需 |
| `outputLanguage` | `en` | `/mcp` 输出语言：`en \| zh \| es \| pt \| hi` |
| `passiveProbeEnabled` | `false` | 周期性探测 streamable-http 服务器 |
| `passiveProbeIntervalMs` | `60000` | 被动探测间隔（ms） |
| `trialEnabled` | `true` | 工具试用台（设置页 + `/mcp call`） |
| `trialTimeoutMs` | `120000` | 每次试用调用的面板侧截止时间（ms） |
| `trialMaxResultChars` | `60000` | 试用结果载荷上限（字符） |
| `writeEnabled` | `false` | 总开关：manager Settings 写入、旧 patch 写入、OAuth 开始/退出、凭据保存都必须显式设为 `true`（只读查看与旧片段复制始终可用） |
| `allowUnattendedWrites` | `false` | 无运行中 agent 时（设置页）是否允许写入；`true` = 信任同页所有代码 |
| `writeVerifyEnabled` | `true` | 每次写入在报成功前对照 loader 重放后的状态复验 |
| `writeVerifyTimeoutMs` | `3000` | 写入复验的轮询预算（毫秒） |
| `backupCount` | `5` | 每次写入保留的 `cordis.patch.yml` 备份数 |
| `catalogEntries` | `[]` | 推荐服务器目录的用户覆盖：追加条目，同 `id` 的条目替换内置条目 |

</details>

profile patch 覆盖示例：

```yaml
- insert:
    - id: mcp-panel
      name: dsh-mcp-panel
      config:
        probeEnabled: false
        outputLanguage: zh
        writeVerifyTimeoutMs: 5000
        backupCount: 10
```

## FAQ

<details>
<summary>面板里的连接状态是实时的吗？没观测到时显示什么？</summary>

0.3 标准 profile 的连接状态来自官方 manager 的 `mcp-manager/status` 事件与 `ctx.mcpManager.watch` 实时流；面板会显示 connecting/connected/waiting-credentials/waiting-authorization/failed/disabled 等阶段、等待原因、OAuth 授权状态、重连计数与最近错误。没有 manager 的旧 profile 才回退到 `mcp/status` seam（按特性探测）。没有观测的连接字段如实显示 `unknown` / `—` 并标注 `statusSource: 'derived'`；退出码与 stderr 尾部在官方暴露前标为*待官方支持*。控制台不伪造连接状态。

</details>

<details>
<summary>控制台会改写我的 cordis.patch.yml 吗？写坏了怎么办？</summary>

manager 条目写入走官方 Settings 的 `config.servers`（不是直接改 YAML），同样默认关闭；`allowUnattendedWrites: false` 时，设置页没有运行中 agent 也需要审批。旧 `@deepseek-ai/dsh-mcp-client` 行写入仍是只追加 patch 片段：profile patch 能添加宿主会 spawn 的 stdio `command`，所以开启写入本质上允许这类代码执行；有运行中 agent 时必须经 `ctx.approval.request` 且只接受 `allowed-once`。manager/旧行写入都使用一次性 preview token（绑定操作、revision/TTL、单次使用），但它**不证明人类确认**——能 preview 的代码也能拿到 token。旧行写入保留 `backupCount` 份备份并在报成功前对照 loader 复验，失败恢复；manager 写入由 Settings revision 冲突检查和官方 service 校验，失败不会写半截。

</details>

<details>
<summary>面板内容会进入模型上下文吗？密钥和 header 会不会泄露？</summary>

不会。面板内容（状态卡、CRUD、试用台、Resources 浏览）只显示在插件页，永不进入模型上下文；只有 `/mcp` 命令输出对模型可读、并可由会话日志重建。渲染前会打码 URL 查询凭据、userinfo 密码、header 值、Bearer token 与 JWT；配置的 `headers` 与 env/header 的**值**从不进入快照，编辑器只见 key。保存凭据时只把值交给 Host 的官方 credentials 服务，之后只显示引用名。manager 写入预览同样只显示保留值的 `***`。

</details>

<details>
<summary>它和官方 mcp-client 是什么关系？会替换或干扰它吗？</summary>

不替换。官方 manager/client 是实现桥接与协议的唯一位置：manager 负责连接生命周期、工具注册与 OAuth，client 负责传输与 `mcp__*` 注册。本插件读取其状态、工具注册表与 loader，通过官方 Settings 改 `config.servers`，通过官方 manager API 触发 restart/授权/退出，旧 profile 才写 patch；不自己实现传输、OAuth 或 MCP 协议，也不注册任何提示词段落。

</details>

## 安全边界

- **桥接层仍是桥接层。** 传输、MCP 协议与 OAuth 流程由官方 manager/client 实现；本插件通过 manager 的 OAuth API 开始/取消/退出授权，不自己实现协议或令牌交换。
- **不伪造状态。** manager 状态未观测时连接字段显示 `unknown` / `—`；退出码与 stderr 尾部绝不臆造。
- **写入默认关闭、两步绑定、失败可诊断。** manager 写入通过官方 Settings 的 `config.servers`，由 Settings revision 冲突检查与官方校验；旧行写入只追加 patch、保留 `backupCount` 份备份并在报成功前对照 loader 复验，loader 没应用时恢复本次备份并如实报失败。被跳过的写绝不显示为成功。
- **写路径的信任模型。** `writeEnabled`（默认 `false`）是 manager Settings、旧 patch、OAuth 开始/退出与凭据保存的总开关；`allowUnattendedWrites`（默认 `false`）决定设置页在**没有运行中 agent** 时能否写入；有运行中 agent 时必须走 `ctx.approval.request` 且只接受 `allowed-once`，忽略调用方自报的任何"已确认"。preview token 只保证预览与写入是同一个操作、可审计，**不证明人类确认**。
- **零提示词注入。** 本插件不注册任何提示词段落；对模型可见的文本只有两个工具/命令描述。

## 权限与数据

- **权限**：`dshWorkshop` manifest 声明 `network:outbound` 与 `native-code:none`。
- **数据**：面板快照不含配置值；manager 条目通过官方 Settings 写入，旧行只写追加 patch（两者默认关闭）。凭据值只写往官方 credentials 服务，快照/预览/错误只显示引用名或 `***`。URL 查询凭据、userinfo 密码、header 值、Bearer token、JWT 在渲染前一律打码。
- **遥测**：无。本面板不添加分析、遥测、广告或托管账户，也不向 PerryLink 发送任何数据。声明的 `network:outbound` 权限用于面板经手的官方 manager/OAuth 与已配置 MCP 端点；MCP 传输流量本身属于官方 manager/client。

## 已知限制

- **prompt 模板与资源订阅** 待官方支持——官方 client 桥接工具与资源，但未桥接 prompts 与订阅。
- **退出码 / stderr 尾部** 在 client 暴露前如实标注*待官方支持*。
- **manager 自有行与注册项只读** —— `config.servers` 可编辑；manager 自己的 server 行、插件注册项由各自 owner 管理，本面板只展示。
- **注册级工具 allow/deny 策略** —— 仍由宿主/上层策略负责；本面板不包装工具注册表，也不改变官方桥接的可见工具集合。
- **连接诊断边界** —— 控制台从不伪造连接状态；不可观测字段显示 `unknown` / `-1` / `—`。退出码/stderr 仍待官方暴露。
- **写入复验而非保证** —— 控制台对照 loader 重放后的状态复验每次写入；loader 未应用时（例如该行由 `$DSH_HOME/cordis.patch.yml` 插入、profile 层补丁够不着）恢复本次备份并如实报失败。

## 兼容性

| 维度 | 状态 |
|---|---|
| 宿主 | DeepSeek Harness `dsh-v0.3.0-rc.4`（2026-12-18 验证）：`engines.dsh >=0.2.2-0 <0.4.0-0`；manager 路径有单元测试，0.2 兼容路径保留。 |
| Node | `^24.22.3 \|\| >=26.13.1` |
| 平台 | Web GUI（双面：Host + 浏览器） |
| 模型 | 任意（面板内容不进入模型上下文；仅 `/mcp` 输出对模型可见） |

## Resources 与 Prompts

Resources 已由上游桥接：base bundle 默认挂载 `@deepseek-ai/dsh-mcp-resources`，官方 client 把每个连接的资源 provider 注册进 `ctx.mcpResources`，该包拥有三个共享工具（`list_mcp_resources`、`list_mcp_resource_templates`、`read_mcp_resource`）。控制台特征探测该服务与已注册工具，并在每个 server 卡上提供只读 Resources 浏览（列表 / 模板 / URI 读取）——每次调用都走**官方工具管线**，结果只显示在本页、绝不进入模型上下文。

MCP **prompt 模板**与**资源订阅**仍待上游；能力一览中 Prompts 标注**待官方支持**。

## 生态与质量

- [Gitee 镜像](https://gitee.com/perrylink/dsh-mcp-panel)（同步镜像，以 GitHub 为准）
- [dshfind 插件页](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel)（安装量与排名）
- [OpenSSF Scorecard 报告](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel)（由 [.github/workflows/scorecard.yml](.github/workflows/scorecard.yml) 驱动）
- [dsh-plugin-doctor 验证报告](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章)（由 [.github/workflows/plugin-doctor.yml](.github/workflows/plugin-doctor.yml) 驱动）
- [DSH Market](https://dsh.market/)（已上架）
- **1024 商店渠道**：先 `npm i -g dsh1024`，再 `dsh1024 plugin --profile web add dsh-mcp-panel`（计入 [deepseek1024.com](https://deepseek1024.com) 安装排行）
- [生态实测知识库](https://perrylink.github.io/dsh-plugin-guide/)：插件开发指南 · 选型实测数据 · 维护取舍判据

### Trust Suite

`dsh-mcp-panel` 是 PerryLink Trust Suite 的 MCP 可见性/控制面。它自身不产出审批或审查裁决；MCP 工具调用仍经过宿主审批链，由 suite 的其他插件在那里工作：

- [dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules) 与 [dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)：在宿主审批接缝上裁决 `ask`/`ai` 工具调用（包括 MCP 工具调用）。本面板不包裹工具注册表，也不覆盖它们的决定。
- [dsh-audit-log](https://github.com/PerryLink/dsh-audit-log)：只追加的哈希链审计日志；开启 `autoIngest` 时记录 `permissionRules/decision` 与 `autoReview/verdict` 事件，供校验与导出。
- [dsh-review-inbox](https://github.com/PerryLink/dsh-review-inbox)：面向权限规则 ask 与 auto-review fallback 的本地人工例外队列。
- [dsh-review-lenses](https://github.com/PerryLink/dsh-review-lenses)：面向变更的审查视图滤镜；是补充，不属于 MCP 状态或工具调用裁决。

各包独立安装且均为可选；本面板不导入、不启动也不依赖它们。各仓当前安装/发布状态请以其仓库为准；本节不表示已完成经过认证的端到端测试。

## 开发

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm pack
pnpm run check:readmes
# real-web-profile smoke: pre-seed DSH_VERIFY_HOME with the packed plugin first
DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json \
  DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs
```

`pnpm run typecheck` 解析本地 harness checkout 的新鲜类型面（tsconfig `paths`），`typecheck:ci` 解析 npm 已发布的 `0.3.0-rc.4` 类型面；两条都要绿。`scripts/verify-headless.mjs` 启动真实 web profile 并打印 `/mcp` 实际输出。发布：`node scripts/release.mjs <x.y.z>` 跑全量门禁、提交并本地打 `v<x.y.z>` 标签（绝不推送）。

配图由 [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) 程序化生成（Python + Pillow 画 hero、手写 SVG 画结构图）：hero 输出 `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp`，结构图输出 `docs/assets/dsh-mcp-panel-flow-v5-{light,dark}.svg`，可重复执行。hero 自 2026-12-13 起改用真实截图 [`docs/assets/dsh-mcp-panel-hero-real.png`](docs/assets/dsh-mcp-panel-hero-real.png)（DSH Web GUI 0.3.0-rc.1，1440×900）；动图自 2026-12-13 起也改为真实 UI 动图 [`docs/assets/dsh-mcp-panel-demo-real.gif`](docs/assets/dsh-mcp-panel-demo-real.gif)（同一次真实采集，960×540，10 fps，25 帧）。旧双主题 hero webp 与旧示意动图保留为 illustrative mockup。

Topics：`dsh`, `dsh-plugin`, `deepseek-harness`, `deepseek`, `cordis`, `mcp`, `mcp-client`, `observability`, `panel`

## 家族与致谢

本项目是 [PerryLink](https://github.com/PerryLink) 维护的 DeepSeek Harness 插件家族成员（全部 Apache-2.0）。如果这个插件帮到了你，**给个 star**——它不解锁任何功能，但会让下一个人更容易找到它。

- [@PerryLink](https://github.com/PerryLink) —— 创建者与维护者。
- [@xiaoyuyu6420](https://github.com/xiaoyuyu6420) —— 诊断出干净 checkout 构建失败背后缺失的 client devDependencies（PR #5）。
- [@feiler0](https://github.com/feiler0) —— 贡献了 stdio MCP 服务器探测（通过 stdin/stdout 完成一次 MCP initialize 握手）（PR #7，以 PR #15 合并）。

<details>
<summary>展开全部插件</summary>

| 插件 | 状态 |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 已退役 — 见仓库 README |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-drill-script-check](https://github.com/PerryLink/dsh-drill-script-check)** |  |
| **[dsh-eia-guide-check](https://github.com/PerryLink/dsh-eia-guide-check)** |  |
| **[dsh-emergency-plan](https://github.com/PerryLink/dsh-emergency-plan)** |  |
| **[dsh-essay-rubric-check](https://github.com/PerryLink/dsh-essay-rubric-check)** |  |
| **[dsh-evidence-check](https://github.com/PerryLink/dsh-evidence-check)** |  |
| **[dsh-export-ctl-check](https://github.com/PerryLink/dsh-export-ctl-check)** |  |
| **[dsh-fast](https://github.com/PerryLink/dsh-fast)** |  |
| **[dsh-fmea-table-check](https://github.com/PerryLink/dsh-fmea-table-check)** |  |
| **[dsh-forecast-penalty](https://github.com/PerryLink/dsh-forecast-penalty)** |  |
| **[dsh-fund-research](https://github.com/PerryLink/dsh-fund-research)** |  |
| **[dsh-github-bot](https://github.com/PerryLink/dsh-github-bot)** |  |
| **[dsh-gongwen-flow-check](https://github.com/PerryLink/dsh-gongwen-flow-check)** |  |
| **[dsh-gongwen-word-check](https://github.com/PerryLink/dsh-gongwen-word-check)** |  |
| **[dsh-guard-plan-qc](https://github.com/PerryLink/dsh-guard-plan-qc)** |  |
| **[dsh-hazchem-check](https://github.com/PerryLink/dsh-hazchem-check)** |  |
| **[dsh-hazplan-check](https://github.com/PerryLink/dsh-hazplan-check)** |  |
| **[dsh-hidden-risk-map](https://github.com/PerryLink/dsh-hidden-risk-map)** |  |
| **[dsh-hs-classify](https://github.com/PerryLink/dsh-hs-classify)** |  |
| **[dsh-icd-rule-check](https://github.com/PerryLink/dsh-icd-rule-check)** |  |
| **[dsh-industry-research](https://github.com/PerryLink/dsh-industry-research)** |  |
| **[dsh-lawcite-adapter](https://github.com/PerryLink/dsh-lawcite-adapter)** |  |
| **[dsh-laya](https://github.com/PerryLink/dsh-laya)** |  |
| **[dsh-lc-doc-check](https://github.com/PerryLink/dsh-lc-doc-check)** |  |
| **[dsh-learning-gap-check](https://github.com/PerryLink/dsh-learning-gap-check)** |  |
| **[dsh-library](https://github.com/PerryLink/dsh-library)** |  |
| **[dsh-local-ai](https://github.com/PerryLink/dsh-local-ai)** |  |
| **[dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions)** |  |
| **[dsh-mask](https://github.com/PerryLink/dsh-mask)** |  |
| **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)** |  |
| **[dsh-medrec-qc](https://github.com/PerryLink/dsh-medrec-qc)** |  |
| **[dsh-memento](https://github.com/PerryLink/dsh-memento)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-nsfc-form-check](https://github.com/PerryLink/dsh-nsfc-form-check)** |  |
| **[dsh-nurse-record-check](https://github.com/PerryLink/dsh-nurse-record-check)** |  |
| **[dsh-observe](https://github.com/PerryLink/dsh-observe)** |  |
| **[dsh-origin-rvc-check](https://github.com/PerryLink/dsh-origin-rvc-check)** |  |
| **[dsh-ota-review-check](https://github.com/PerryLink/dsh-ota-review-check)** |  |
| **[dsh-output-styles](https://github.com/PerryLink/dsh-output-styles)** |  |
| **[dsh-paper-doc-adapter](https://github.com/PerryLink/dsh-paper-doc-adapter)** |  |
| **[dsh-param-repair](https://github.com/PerryLink/dsh-param-repair)** |  |
| **[dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules)** |  |
| **[dsh-permit-report-check](https://github.com/PerryLink/dsh-permit-report-check)** |  |
| **[dsh-phocinae](https://github.com/PerryLink/dsh-phocinae)** |  |
| **[dsh-phone-inbox](https://github.com/PerryLink/dsh-phone-inbox)** |  |
| **[dsh-pipeline-check](https://github.com/PerryLink/dsh-pipeline-check)** |  |
| **[dsh-pleading-draft](https://github.com/PerryLink/dsh-pleading-draft)** |  |
| **[dsh-policy-brief-draft](https://github.com/PerryLink/dsh-policy-brief-draft)** |  |
| **[dsh-power-loss-split](https://github.com/PerryLink/dsh-power-loss-split)** |  |
| **[dsh-power-ticket-check](https://github.com/PerryLink/dsh-power-ticket-check)** |  |
| **[dsh-ppap-check](https://github.com/PerryLink/dsh-ppap-check)** |  |
| **[dsh-primer](https://github.com/PerryLink/dsh-primer)** |  |
| **[dsh-protest-deadline](https://github.com/PerryLink/dsh-protest-deadline)** |  |
| **[dsh-railway-window](https://github.com/PerryLink/dsh-railway-window)** |  |
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 已退役 — 见仓库 README |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 已退役 — 见仓库 README |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## License

[LICENSE](LICENSE)（Apache License 2.0）© 2026 dsh-mcp-panel contributors

<p align="center"><sub>Apache-2.0 · 社区插件，与 DeepSeek 无关。</sub></p>

<p align="center"><sub>工具链：<a href="https://github.com/PerryLink/dsh-plugin-guide">dsh-plugin-guide</a> · <a href="https://github.com/PerryLink/dsh-standards">dsh-standards</a> · <a href="https://github.com/PerryLink/dsh-plugin-start">dsh-plugin-start</a></sub></p>
