# MCP 面板（dsh-mcp-panel）

官方 DeepSeek Harness MCP 客户端的可视化管理控制台：实时连接观测、Settings 驱动的服务器 CRUD、OAuth 授权与隔离工具试用台。

## 信任与资源边界

| 维度 | 当前规格 |
| :--- | :--- |
| 模型工具占用 | 默认不注入系统提示词；仅按需注册 1 个后台探测工具 `mcp_probe`（可通过 `probeEnabled: false` 关闭） |
| 写入默认关闭 | `writeEnabled` 默认 `false`；开启后有运行中 agent 时所有写入强制经过 `ctx.approval.request` |
| 状态诚实原则 | 优先读取官方 `ctx.mcpManager` 实时流，未观测到的字段如实标为 `unknown` / `—`，绝不伪造状态 |
| 隔离试用 | 工具试用直连官方 `ctx.tools.execute()` 权限链，结果仅面板可见，永不污染模型上下文 |
| 激活方式 | 支持 `hot-reload`，Web 端集成于 **插件 → MCP**，CLI 提供 `/mcp` 命令面 |

![dsh-mcp-panel 真实界面预览](docs/assets/dsh-mcp-panel-hero-real.png)

## 为什么用 MCP 面板而不是手改 `cordis.yml`

- **告别手改 YAML 与盲排错**：直接查看每个 MCP 服务器的实时连接阶段、重连计数、授权状态与模型可见工具清单，自动根据脱敏错误文本派生 `ENOENT` / 超时 / `401` / 限流等自愈建议。
- **双通道受控写入与安全回滚**：标准 manager 条目通过官方 Settings 编辑 `config.servers` 并带 revision 冲突检测，密钥经 `${credential:REF}` 交由宿主 `credentials` 服务保存；旧独立 client 行采用追加型 patch 片段，自动保留 `backupCount` 份备份并在 loader 复验失败时自动回滚。
- **隔离工具试用与 MCP Apps 探测**：在面板或命令行直接试跑任意 MCP 工具，完整走宿主审批链，同时不占用会话上下文；支持只读 Resources 浏览与 MCP Apps（`SEP-1865` / `ui://`）能力探测。

![dsh-mcp-panel 读取与写入双通道架构](docs/assets/dsh-mcp-panel-flow-v5-light.svg)

## 快速安装

### 方式一：DSH 官方市场（推荐）

在 DeepSeek Harness 打开 **Discover（插件市场）**，搜索 `dsh-mcp-panel` 或 `MCP 面板`，点击 **Install** 即可热重载生效。

### 方式二：CLI 命令安装

```bash
dsh plugin --profile web add dsh-mcp-panel
```

安装后打开 Web GUI 的 **插件 → MCP**，或在会话中输入 `/mcp` 验证：

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

## 常用斜杠命令（`/mcp`）

- `/mcp`：每服务器一行实时状态摘要。
- `/mcp <server> tools`：列出模型可见的 `mcp__*` 工具名与描述。
- `/mcp <server> health`：基于脱敏错误文本输出自愈诊断建议。
- `/mcp <server> probe` 与 `restart`：发起后台连通性探测或重启 manager 托管服务器。
- `/mcp <server> call <tool> [json]`：通过官方管线隔离试用工具调用。

## 常用配置项

| 配置键 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | 是否注册 `mcp_probe` 后台连通性探测工具 |
| `probeTimeoutMs` | `10000` | 单次连通性探测超时时间（毫秒） |
| `outputLanguage` | `en` | `/mcp` 输出语言（`en` / `zh` / `es` / `pt` / `hi`） |
| `writeEnabled` | `false` | 写入总开关：Settings 编辑、旧 patch、OAuth 与凭据保存均需显式开启 |
| `allowUnattendedWrites` | `false` | 无运行中 agent 时（设置页）是否允许直接写入 |
| `writeVerifyEnabled` | `true` | 每次写入报成功前是否对照 loader 重放状态复验 |
| `backupCount` | `5` | 旧行 patch 每次写入保留的备份份数 |

## 安全与脱敏边界

- URL 凭据、Header 值、`args` 密钥参数、Bearer Token 与 JWT 在渲染输出前一律自动脱敏。
- 默认纯只读观测；仅在显式开启 `writeEnabled: true` 后启用写入与 OAuth 动作，且有运行中 agent 时强制 `allowed-once` 人工审批。
