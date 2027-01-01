# dsh-mcp-panel 视觉资产盘点与 3 张分镜截屏清单

## 一、现有 `docs/assets/` 资产盘点

- `dsh-mcp-panel-hero-real.png`（133 KB）：已复用于 `docs/MARKET-{zh,en}.md` 与 `docs/README-vNext-draft.md`。
- `dsh-mcp-panel-flow-v5-{light,dark}.svg`（15 KB）：已复用于市场页与 GitHub README 明暗自适应架构图。
- `dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp`（65–69 KB）：已复用于 GitHub README 首屏横幅。
- `dsh-mcp-panel-demo-real.gif`（249 KB）与 `demo.gif`（59 KB）：体积均合理，可保留作动图演示。

## 二、建议补拍的 3 张高转化分镜截屏

1. **分镜 1（`docs/assets/dsh-mcp-panel-shot01-live-health.png`）**：打开 Web GUI **插件 → MCP**，同时展示在线服务器状态、工具数量与一条故障服务器的脱敏 `health` 自愈建议卡片。
2. **分镜 2（`docs/assets/dsh-mcp-panel-shot02-isolated-trial.png`）**：在隔离工具试用台发起一次只读工具调用（如 `echo`），截取请求 JSON 参数与脱敏响应结果同屏，突出“不污染对话上下文”。
3. **分镜 3（`docs/assets/dsh-mcp-panel-shot03-settings-crud.png`）**：在 `writeEnabled: true` 下打开服务器编辑弹窗，展示 `${credential:REF}` 凭据引用与保存前审批确认界面。
