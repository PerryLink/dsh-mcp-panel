<!--
  DRAFT: 新版专业 GitHub README 草案（7 屏结构）
  说明：暂存为 docs/README-vNext-draft.md，不覆盖根目录 README.md，
  以保持 11 语同步门禁 scripts/check-readme-sync.mjs 全绿。
-->

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-hero-zh-dark.webp">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-hero-zh-light.webp">
  <img alt="dsh-mcp-panel — DeepSeek Harness MCP 可视化管理控制台" src="docs/assets/dsh-mcp-panel-hero-zh-light.webp" width="840">
</picture>

# dsh-mcp-panel · MCP 面板

**状态诚实、默认只读、带隔离工具试用台的 DeepSeek Harness MCP 管理控制台**

`v0.8.1` · `Apache-2.0` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node >=24.22.3` · `累计下载 53,336+`

</div>

## 信任与资源边界

| 维度 | 工程规格 |
| :--- | :--- |
| 模型工具占用 | 不注入系统提示词；仅可选注册 1 个后台探测工具 `mcp_probe`（可通过 `probeEnabled: false` 关闭） |
| 默认只读安全 | `writeEnabled` 默认 `false`；开启后有运行中 agent 时所有写入强制走 `ctx.approval.request`（`allowed-once`） |
| 状态诚实原则 | 优先读取官方 `ctx.mcpManager` 实时流，未观测字段如实标 `unknown` / `—`，绝不编造状态 |
| 隔离试用台 | 工具试用走官方 `ctx.tools.execute()` 权限与审批链，结果仅面板可见，永不进入模型上下文 |
| 激活方式 | 支持 `hot-reload`，Web 端集成于 **插件 → MCP**，CLI 提供 `/mcp` 命令 |

## 为什么不用手改 `cordis.yml` 维护 MCP

| 常见问题 | 手改 YAML + 在对话里盲测 | `dsh-mcp-panel` 的工程解法 |
| :--- | :--- | :--- |
| 改坏缩进或明文写死密钥 | 配置失效、密钥易泄 | 官方 Settings CRUD + revision 冲突检测 + `${credential:REF}` 宿主凭据托管 + 自动备份回滚 |
| MCP 连不上但看不到原因 | 翻终端日志盲猜 | 实时连接阶段、重连计数与脱敏错误自愈建议（`ENOENT`/超时/`401`/限流） |
| 测试工具污染对话上下文 | 试用结果吃掉 Token | 面板/CLI 隔离试用台，走真实审批链但结果不入上下文 |

## 真实界面与可复现演示

![dsh-mcp-panel 真实界面预览](docs/assets/dsh-mcp-panel-hero-real.png)

> 待补齐分镜（见 `docs/SCREENSHOT-STORYBOARD.md`）：
> - `shot-01`: **插件 → MCP** 服务器实时状态卡片 + 重连计数 + 自愈建议同屏
> - `shot-02`: 隔离工具试用台运行 `echo` 并在面板展示脱敏 JSON 输出
> - `shot-03`: Settings 新增/编辑 MCP 服务器时的 `${credential:REF}` 凭据托管与审批确认框

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

## 60 秒快速上手

### 方式一：DSH 官方市场（推荐）

打开 **Discover（插件市场）**，搜索 `dsh-mcp-panel` 或 `MCP 面板`，点击 **Install** 即可热重载生效。

### 方式二：CLI 安装

```bash
dsh plugin --profile web add dsh-mcp-panel
```

## 架构与数据流

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="dsh-mcp-panel 读取与写入双通道架构图" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="840">
</picture>

## 核心配置与安全边界

- 常用配置键：`probeEnabled`（`true`）、`probeTimeoutMs`（`10000`）、`outputLanguage`（`en`/`zh` 等）、`writeEnabled`（`false`）、`allowUnattendedWrites`（`false`）、`writeVerifyEnabled`（`true`）、`backupCount`（`5`）。
- URL 凭据、Header 值、`args` 密钥参数、Bearer Token 与 JWT 在渲染输出前一律自动脱敏。

## 常见问题排查

- **面板里的编辑/保存按钮不可点**：`writeEnabled` 默认 `false`（安全只读），请在配置中显式开启 `writeEnabled: true`。
- **连接报错但提示信息被打了码**：这是安全脱敏机制（屏蔽 Token/Header），可运行 `/mcp <server> health` 获取针对性自愈建议。
