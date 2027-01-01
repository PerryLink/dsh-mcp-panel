<div align="center">

# dsh-mcp-panel

**面向 DeepSeek Harness 的 MCP 管理控制台：实时状态观测、Settings 驱动的服务器 CRUD、OAuth 授权与隔离工具试用台**

当前版本 `v0.8.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

**简体中文** · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="dsh-mcp-panel 插件 → MCP 实时连接状态与工具清单实拍" width="100%">
  <br><sub>真实 DSH Web UI 截屏：<strong>插件 → MCP</strong> 面板实时连接状态、工具清单与脱敏目标展示</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="dsh-mcp-panel 隔离工具试用台请求与脱敏响应同屏" width="100%">
      <br><sub>隔离工具试用台：请求 JSON 与脱敏响应同屏展示，不污染对话上下文</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="dsh-mcp-panel 服务器编辑弹窗与凭据引用" width="100%">
      <br><sub><code>writeEnabled: true</code> 下服务器编辑弹窗与 <code>${credential:MCP_TOKEN}</code> 凭据引用</sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> 兼容性：DSH `>=0.4.0-rc.1 <0.5.0-0`（已对齐 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · 社区插件，与 DeepSeek 官方无关
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**53,336**（2026-08-14 至 2026-12-21，npm 官方口径）
<!-- /automd:npm-downloads -->

## 痛点与定位

直接手改 `cordis.yml` 维护多个 MCP 服务器不仅容易写错缩进和密钥，还缺乏实时连接状态与健康诊断，每次测试工具又容易污染模型上下文。`dsh-mcp-panel` 构建在官方 `@deepseek-ai/dsh-mcp-manager`（以及旧独立 `@deepseek-ai/dsh-mcp-client` 行）之上，将服务器增删改、OAuth 授权、只读 Resources 浏览与工具试用收进统一的 Web UI 与 `/mcp` 命令面，并保持状态诚实、写入默认关闭且可逆。

- **零上下文膨胀与状态诚实**：不注册常驻模型工具、不注入系统提示词；优先读取 `ctx.mcpManager` 与 `mcp-manager/status` 实时流，未观测到的字段如实标为 `unknown` / `—`，绝不伪造状态。
- **双通道写入与安全回滚**：标准 manager 条目经官方 Settings 编辑 `config.servers` 并带 revision 冲突检测；旧独立 client 行采用追加型 patch 片段，自动保留 `backupCount` 份备份并在 loader 复验失败时回滚。
- **隔离工具试用与 MCP Apps 探测**：通过官方 `ctx.tools.execute()` 管线试用工具，完整触发宿主权限与审批链，结果仅面板可见永不进入模型上下文；自 `0.8.0` 起支持 MCP Apps（`SEP-1865` / `ui://`）能力探测。

## 架构与数据流

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="dsh-mcp-panel 读取与写入双通道架构图" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **只读观测与诊断通道**：优先读取 `ctx.mcpManager`（含 `config.servers`、插件注册项与实时状态流），无 manager 时回退至独立 `dsh-mcp-client` 行；对错误文本与敏感凭据脱敏后输出至 **插件 → MCP** 与 `/mcp`。
2. **受控写入与 OAuth 通道**：`writeEnabled` 默认关闭；开启后，manager 条目走官方 Settings CRUD 与 OAuth 授权/退出，密钥通过 `${credential:REF}` 交由宿主 `credentials` 服务保存，旧行写入经 preview token、备份与 loader 重放复验闭环。
3. **隔离试用与资源浏览**：工具试用直连官方 `ctx.tools.execute()`，Resources 浏览自动探测 `@deepseek-ai/dsh-mcp-resources` 桥接接口，所有结果与错误仅限面板消费。

## 3 分钟上手

### 1. 安装插件

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. 验证挂载并试用命令

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

也可打开 DSH Web GUI 的 **插件 → MCP** 页面，直观查看各服务器连接阶段、重连计数、工具清单与健康自愈建议。

## 命令与能力清单

| 表面 | 类型 | 说明 |
| :--- | :--- | :--- |
| `/mcp` | 命令 | 每服务器一行实时状态摘要，支持模型与会话日志重建 |
| `/mcp <server> tools` | 命令 | 列出模型可见的 `mcp__*` 工具名与描述 |
| `/mcp <server> health` | 命令 | 基于脱敏错误文本派生 ENOENT/超时/401/限流等自愈建议 |
| `/mcp <server> probe` | 命令 | 启动后台连通性探测（manager / streamable-http / stdio） |
| `/mcp <server> restart` | 命令 | 重启 manager 托管的 MCP 服务器 |
| `/mcp <server> call <tool> [json]` | 命令 | 经官方 `ctx.tools.execute()` 管线隔离试用工具 |
| `mcp_probe` | 工具 | 可选后台连通性探测工具（由 `probeEnabled` 控制） |
| **插件 → MCP** / `mcpPanel` | Web UI / Remote | 状态卡片、Settings CRUD、OAuth、Resources 浏览与工具试用台 |

## 配置

可在 `cordis.patch.yml` 中覆盖以下 7 个常用配置项（全部 16 项详见 [完整配置参考](docs/configuration.md)）：

| 配置键 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | 是否注册 `mcp_probe` 后台连通性探测工具 |
| `probeTimeoutMs` | `10000` | 单次连通性探测超时时间（毫秒） |
| `outputLanguage` | `en` | `/mcp` 输出语言（`en` / `zh` / `es` / `pt` / `hi`） |
| `writeEnabled` | `false` | 写入总开关：manager Settings、旧 patch、OAuth 与凭据保存均需显式开启 |
| `allowUnattendedWrites` | `false` | 无运行中 agent 时（设置页）是否允许直接写入 |
| `writeVerifyEnabled` | `true` | 每次写入报成功前是否对照 loader 重放状态复验 |
| `backupCount` | `5` | 旧行 patch 每次写入保留的 `cordis.patch.yml` 备份份数 |

## 安全边界与开发验证

- **写入信任与脱敏边界**：有运行中 agent 时所有写入强制经过 `ctx.approval.request` 且仅接受 `allowed-once`；URL 凭据、Header 值、`args` 密钥参数、Bearer Token 与 JWT 渲染前一律脱敏。详见 [SECURITY.md](SECURITY.md) 与 [PRIVACY.md](PRIVACY.md)。
- **本地验证与生态**：运行 `pnpm run check` 执行 lint、版本同步、类型检查、单测与 11 语 README 同步校验；兼容性矩阵见 [docs/compatibility.md](docs/compatibility.md)，全部插件家族见 [docs/family.md](docs/family.md)。

<!-- automd:footer -->
参见 [CONTRIBUTING](CONTRIBUTING.md)、[SECURITY](SECURITY.md)、[PRIVACY](PRIVACY.md) 与 [CHANGELOG](CHANGELOG.md)。基于 [Apache-2.0](LICENSE) 协议开源。
<!-- /automd:footer -->
