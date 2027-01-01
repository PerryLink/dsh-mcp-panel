<div align="center">

# dsh-mcp-panel

**DeepSeek Harness 向け MCP 管理コンソール：リアルタイム状態監視、Settings 連携 CRUD、OAuth 操作、隔離ツール試用台**

現在バージョン `v0.8.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · **日本語** · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="dsh-mcp-panel Plugins MCP ライブ接続状態とツール一覧" width="100%">
  <br><sub>実機 DSH Web UI：<strong>Plugins → MCP</strong> のライブ接続状態・ツール一覧・マスク済みターゲット表示</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="dsh-mcp-panel 隔離ツール試用ベンチのリクエストとレスポンス" width="100%">
      <br><sub>隔離ツール試用ベンチ：会話コンテキストを汚さず JSON 引数とマスク済み応答を確認</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="dsh-mcp-panel サーバー編集モーダルと資格情報参照" width="100%">
      <br><sub><code>writeEnabled: true</code> 下のサーバー編集モーダルと <code>${credential:MCP_TOKEN}</code> 参照</sub>
    </td>
  </tr>
</table>

## 課題と位置づけ

複数の MCP サーバーを `cordis.yml` で手編集すると設定ミスや秘密鍵の扱い漏れが起きやすく、接続診断やツール試用でもモデルコンテキストを汚しがちです。`dsh-mcp-panel` は公式 `@deepseek-ai/dsh-mcp-manager`（および旧独立 `@deepseek-ai/dsh-mcp-client` 行）の上に構築され、サーバー CRUD、OAuth 認証、読み取り専用 Resources 閲覧、隔離ツール試用を Web UI と `/mcp` コマンドに統合します。書き込みはデフォルトで無効かつロールバック可能です。

- **ゼロコンテキスト肥大・誠実な状態表示**：常駐モデルツール登録やシステムプロンプト注入を行わず、`ctx.mcpManager` と `mcp-manager/status` から実測値を取得。未観測項目は `unknown` / `—` として正直に表示します。
- **可逆なデュアル書き込み経路**：manager 項目は公式 Settings 経由で revision 競合検査付き編集を行い、旧 client 行は追記型パッチ＋ `backupCount` 世代バックアップ＋ loader 再検証ロールバックで保護します。
- **隔離ツール試用と MCP Apps 検出**：公式 `ctx.tools.execute()` パイプライン経由でツールを試用し結果をパネル内に閉じ込めます。`0.8.0` からは MCP Apps（`SEP-1865` / `ui://`）能力検出にも対応します。

## アーキテクチャとデータフロー

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="dsh-mcp-panel 読み取り・書き込みデュアルチャネル構成図" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **読み取り・診断チャネル**：`ctx.mcpManager`（`config.servers`、プラグイン登録、リアルタイム状態ストリーム）を優先参照し、未導入時は旧 `dsh-mcp-client` 行へフォールバック。機密情報をマスクして **Plugins → MCP** と `/mcp` に表示します。
2. **ガード付き書き込み・OAuth チャネル**：`writeEnabled: false` が既定。有効化後は Settings CRUD・OAuth 操作・`${credential:REF}` による公式 `credentials` 保存、または preview token 付きの旧パッチ書き込みを実行します。
3. **隔離試用とリソース閲覧**：`ctx.tools.execute()` による試用と `@deepseek-ai/dsh-mcp-resources` 連携による読み取り専用閲覧を提供し、出力をモデルコンテキストへ混入させません。

## 3 分クイックスタート

### 1. プラグインをインストール

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. 状態確認とツール試用

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

DSH Web GUI の **Plugins → MCP** でも、接続フェーズ、再接続回数、ツール一覧、自己修復ヒントを確認できます。

## コマンドと機能一覧

| サーフェス | 種別 | 役割 |
| :--- | :--- | :--- |
| `/mcp` | コマンド | サーバーごとの 1 行リアルタイム状態サマリー |
| `/mcp <server> tools` | コマンド | モデルから見える `mcp__*` ツール名と説明を一覧表示 |
| `/mcp <server> health` | コマンド | マスク済みエラーから ENOENT・タイムアウト・401 等の修復ヒントを生成 |
| `/mcp <server> probe` | コマンド | バックグラウンド疎通プローブ（manager / streamable-http / stdio） |
| `/mcp <server> restart` | コマンド | manager 管理下の MCP サーバーを再起動 |
| `/mcp <server> call <tool> [json]` | コマンド | 公式 `ctx.tools.execute()` パイプラインでツールを試用 |
| `mcp_probe` | ツール | 任意のバックグラウンド疎通プローブツール（`probeEnabled` で制御） |
| **Plugins → MCP** / `mcpPanel` | Web UI / Remote | 状態カード、Settings CRUD、OAuth、Resources 閲覧、ツール試用台 |

## 設定

`cordis.patch.yml` で上書きできる主要な 7 項目です（全 16 項目は [docs/configuration.md](docs/configuration.md) を参照）：

| キー | 既定値 | 説明 |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | `mcp_probe` バックグラウンド疎通プローブツールを登録する |
| `probeTimeoutMs` | `10000` | 1 回の疎通プローブのタイムアウト（ミリ秒） |
| `outputLanguage` | `en` | `/mcp` 出力言語（`en` / `zh` / `es` / `pt` / `hi`） |
| `writeEnabled` | `false` | 書き込み総スイッチ（Settings CRUD・旧パッチ・OAuth・資格情報保存に必須） |
| `allowUnattendedWrites` | `false` | 実行中エージェントが無い場合に設定画面からの直接書き込みを許可する |
| `writeVerifyEnabled` | `true` | 成功応答前に loader 再実行状態で書き込み結果を検証する |
| `backupCount` | `5` | 旧パッチ書き込み時に保持する `cordis.patch.yml` のバックアップ世代数 |

## セキュリティ境界と開発検証

- **書き込み信頼とマスキング**：実行中エージェントがある場合の書き込みは `ctx.approval.request`（`allowed-once` のみ）を必須とし、URL 資格情報・ヘッダー値・`args` 内シークレット・Bearer トークン・JWT は表示・出力前にマスクします。詳細は [SECURITY.md](SECURITY.md) および [PRIVACY.md](PRIVACY.md) を参照してください。
- **ローカル検証とエコシステム**：`pnpm run check` で lint・バージョン同期・型検査・単体テスト・11 言語 README 同期を一括検証できます。互換性は [docs/compatibility.md](docs/compatibility.md)、プラグイン一覧は [docs/family.md](docs/family.md) を参照してください。[Apache-2.0](LICENSE) ライセンスで公開されています。
