<div align="center">

# dsh-mcp-panel

**面向 DeepSeek Harness 的 MCP 管理控制台：即時狀態觀測、Settings 驅動的伺服器 CRUD、OAuth 授權與隔離工具試用台**

目前版本 `v0.8.2` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · **繁體中文** · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="dsh-mcp-panel 外掛 → MCP 即時連線狀態與工具清單實拍" width="100%">
  <br><sub>真實 DSH Web UI 截圖：<strong>外掛 → MCP</strong> 面板即時連線狀態、工具清單與脫敏目標展示</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="dsh-mcp-panel 隔離工具試用台請求與脫敏回應同屏" width="100%">
      <br><sub>隔離工具試用台：請求 JSON 與脫敏回應同屏展示，不污染對話上下文</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="dsh-mcp-panel 伺服器編輯彈窗與憑證引用" width="100%">
      <br><sub><code>writeEnabled: true</code> 下伺服器編輯彈窗與 <code>${credential:MCP_TOKEN}</code> 憑證引用</sub>
    </td>
  </tr>
</table>

## 痛點與定位

直接手改 `cordis.yml` 維護多個 MCP 伺服器不僅容易寫錯縮排與金鑰，也缺乏即時連線狀態與健康診斷，每次測試工具又容易污染模型上下文。`dsh-mcp-panel` 建立在官方 `@deepseek-ai/dsh-mcp-manager`（與舊獨立 `@deepseek-ai/dsh-mcp-client` 行）之上，將伺服器增刪改、OAuth 授權、唯讀 Resources 瀏覽與工具試用整合至統一的 Web UI 與 `/mcp` 命令面，並維持狀態誠實、寫入預設關閉且可逆。

- **零上下文膨脹與狀態誠實**：不註冊常駐模型工具、不注入系統提示詞；優先讀取 `ctx.mcpManager` 與 `mcp-manager/status` 即時串流，未觀測欄位如實標示為 `unknown` / `—`。
- **雙通道寫入與安全回滾**：標準 manager 條目透過官方 Settings 編輯 `config.servers` 並具 revision 衝突檢查；舊獨立 client 行採追加型 patch 片段，自動保留 `backupCount` 份備份並於 loader 複驗失敗時回滾。
- **隔離工具試用與 MCP Apps 偵測**：經由官方 `ctx.tools.execute()` 管線試用工具，完整觸發宿主權限與審批鏈，結果僅限面板可見；自 `0.8.0` 起支援 MCP Apps（`SEP-1865` / `ui://`）能力偵測。

## 架構與資料流

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="dsh-mcp-panel 讀取與寫入雙通道架構圖" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **唯讀觀測與診斷通道**：優先讀取 `ctx.mcpManager`（含 `config.servers`、外掛註冊項與即時狀態串流），無 manager 時回退至舊 `dsh-mcp-client` 行；錯誤與憑證脫敏後輸出至 **外掛 → MCP** 與 `/mcp`。
2. **受控寫入與 OAuth 通道**：`writeEnabled` 預設關閉；開啟後 manager 條目走官方 Settings CRUD 與 OAuth 授權/登出，金鑰透過 `${credential:REF}` 交由宿主 `credentials` 服務保存，舊行寫入經 preview token、備份與 loader 重放複驗閉環。
3. **隔離試用與資源瀏覽**：工具試用直連官方 `ctx.tools.execute()`，Resources 瀏覽自動偵測 `@deepseek-ai/dsh-mcp-resources` 橋接介面，所有結果僅限面板使用。

## 3 分鐘上手

### 1. 安裝外掛

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. 驗證掛載並試用命令

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

亦可開啟 DSH Web GUI 的 **外掛 → MCP** 頁面，檢視各伺服器連線階段、重連次數、工具清單與自癒診斷建議。

## 命令與能力清單

| 表面 | 類型 | 說明 |
| :--- | :--- | :--- |
| `/mcp` | 命令 | 每伺服器一行即時狀態摘要 |
| `/mcp <server> tools` | 命令 | 列出模型可見的 `mcp__*` 工具名稱與描述 |
| `/mcp <server> health` | 命令 | 由脫敏錯誤文本推導 ENOENT/逾時/401/限流等自癒建議 |
| `/mcp <server> probe` | 命令 | 執行背景連通性探測（manager / streamable-http / stdio） |
| `/mcp <server> restart` | 命令 | 重新啟動 manager 託管的 MCP 伺服器 |
| `/mcp <server> call <tool> [json]` | 命令 | 經官方 `ctx.tools.execute()` 管線隔離試用工具 |
| `mcp_probe` | 工具 | 可選背景連通性探測工具（由 `probeEnabled` 控制） |
| **外掛 → MCP** / `mcpPanel` | Web UI / Remote | 狀態卡片、Settings CRUD、OAuth、Resources 瀏覽與工具試用台 |

## 設定

可在 `cordis.patch.yml` 中覆寫以下 7 個常用設定鍵（完整 16 項見 [docs/configuration.md](docs/configuration.md)）：

| 設定鍵 | 預設值 | 說明 |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | 是否註冊 `mcp_probe` 背景連通性探測工具 |
| `probeTimeoutMs` | `10000` | 單次連通性探測逾時時間（毫秒） |
| `outputLanguage` | `en` | `/mcp` 輸出語言（`en` / `zh` / `es` / `pt` / `hi`） |
| `writeEnabled` | `false` | 寫入總開關：manager Settings、舊 patch、OAuth 與憑證保存均須顯式開啟 |
| `allowUnattendedWrites` | `false` | 無執行中 agent 時（設定頁）是否允許直接寫入 |
| `writeVerifyEnabled` | `true` | 每次寫入回報成功前是否對照 loader 重放狀態複驗 |
| `backupCount` | `5` | 舊行 patch 每次寫入保留的 `cordis.patch.yml` 備份份數 |

## 安全邊界與開發驗證

- **寫入信任與脫敏邊界**：有執行中 agent 時所有寫入強制經過 `ctx.approval.request` 且僅接受 `allowed-once`；URL 憑證、Header 值、`args` 金鑰參數、Bearer Token 與 JWT 渲染前一律脫敏。詳見 [SECURITY.md](SECURITY.md) 與 [PRIVACY.md](PRIVACY.md)。
- **本地驗證與生態**：執行 `pnpm run check` 完成 lint、版本同步、型別檢查、單元測試與 11 語 README 同步校驗；相容性見 [docs/compatibility.md](docs/compatibility.md)，完整家族見 [docs/family.md](docs/family.md)。基於 [Apache-2.0](LICENSE) 授權開源。
