<div align="center">

# dsh-mcp-panel

**MCP Management Console for DeepSeek Harness: Live Status, Settings-Backed CRUD, OAuth Actions & Isolated Tool Trial Console**

Current version `v0.8.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · **English** · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="dsh-mcp-panel Plugins MCP live status and tool inventory real capture" width="100%">
  <br><sub>Real DSH Web UI capture: <strong>Plugins → MCP</strong> live server status, tool inventory, and sanitized target view</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="dsh-mcp-panel isolated tool trial bench request and response" width="100%">
      <br><sub>Isolated tool trial bench: JSON parameters and sanitized output without polluting chat context</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="dsh-mcp-panel server edit modal with credential reference" width="100%">
      <br><sub>Server edit modal under <code>writeEnabled: true</code> with <code>${credential:MCP_TOKEN}</code> reference</sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> Compatibility: DSH `>=0.4.0-rc.1 <0.5.0-0` (aligned with `0.4.1-alpha.1` default PTC mode) · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · Community plugin, unaffiliated with DeepSeek
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Cumulative npm downloads: **53,336** (2026-08-14 to 2026-12-21, official npm registry figures)
<!-- /automd:npm-downloads -->

## Why dsh-mcp-panel

Hand-editing `cordis.yml` to manage multiple MCP servers is error-prone, lacks live health visibility, and forces you to pollute model context just to test a tool. `dsh-mcp-panel` builds on top of the official `@deepseek-ai/dsh-mcp-manager` (with legacy `@deepseek-ai/dsh-mcp-client` fallback) to unify live diagnostics, Settings-backed server CRUD, OAuth actions, read-only Resources browsing, and isolated tool trials into a single Web UI and `/mcp` command surface with writes disabled by default.

- **Zero context bloat & honest status**: Registers no permanent model tools and injects no system prompt text; reads live `ctx.mcpManager` and `mcp-manager/status` streams and reports unobserved fields honestly as `unknown` / `—`.
- **Reversible dual-path writes**: Edits manager `config.servers` through official Settings with revision conflict checks; legacy standalone client rows use append-only patch fragments with `backupCount` timestamped backups and automatic loader-replay rollback.
- **Isolated tool trial & MCP Apps detection**: Trials tools through the official `ctx.tools.execute()` pipeline (preserving host permission and approval chains) without injecting results into model context; since `0.8.0`, detects MCP Apps (`SEP-1865` / `ui://`) capabilities.

## Architecture & Flow

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="dsh-mcp-panel read and write dual-channel architecture" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **Read & diagnostics channel**: Reads `ctx.mcpManager` (`config.servers`, plugin-registered entries, and live status stream) first, falling back to legacy `dsh-mcp-client` rows; redacts secrets and error strings before rendering in **Plugins → MCP** and `/mcp`.
2. **Guarded write & OAuth channel**: Disabled by default (`writeEnabled: false`); when enabled, manager edits use official Settings CRUD and OAuth sign-in/sign-out with `${credential:REF}` via host `credentials`, while legacy patches require preview tokens, backups, and loader verification.
3. **Isolated trial & resources**: Runs trial calls through `ctx.tools.execute()` and probes `@deepseek-ai/dsh-mcp-resources` for read-only resource browsing; all output stays panel-only.

## Quickstart

### 1. Install the Plugin

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. Inspect Status & Trial Tools

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

You can also open **Plugins → MCP** in the DSH Web GUI to view live connection phases, reconnect counts, tool catalogs, and self-healing diagnostics.

## Commands & Capabilities

| Surface | Kind | Purpose |
| :--- | :--- | :--- |
| `/mcp` | Command | One-line live status summary per MCP server |
| `/mcp <server> tools` | Command | Lists model-visible `mcp__*` tool names and descriptions |
| `/mcp <server> health` | Command | Derives self-healing hints from redacted errors (ENOENT, timeout, 401, rate limits) |
| `/mcp <server> probe` | Command | Runs background connectivity probe (manager / streamable-http / stdio) |
| `/mcp <server> restart` | Command | Restarts a manager-owned MCP server |
| `/mcp <server> call <tool> [json]` | Command | Trials a tool via the official `ctx.tools.execute()` pipeline |
| `mcp_probe` | Tool | Optional background connectivity probe tool (controlled by `probeEnabled`) |
| **Plugins → MCP** / `mcpPanel` | Web UI / Remote | Status cards, Settings CRUD, OAuth, Resources browser & tool trial console |

## Configuration

Override these 7 common Schemastery `Config` keys in `cordis.patch.yml` (all 16 keys are documented in [docs/configuration.md](docs/configuration.md)):

| Key | Default | Description |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | Register the `mcp_probe` background connectivity probe tool |
| `probeTimeoutMs` | `10000` | Single connectivity probe timeout in milliseconds |
| `outputLanguage` | `en` | `/mcp` output language (`en` / `zh` / `es` / `pt` / `hi`) |
| `writeEnabled` | `false` | Master write gate for Settings CRUD, legacy patches, OAuth actions, and credential saves |
| `allowUnattendedWrites` | `false` | Allow Settings-page writes when no agent is running |
| `writeVerifyEnabled` | `true` | Verify every write against loader replay state before reporting success |
| `backupCount` | `5` | Number of timestamped `cordis.patch.yml` backups kept for legacy patch writes |

## Security & Development

- **Write trust & redaction**: Whenever an agent is active, writes require `ctx.approval.request` (`allowed-once` only); URL credentials, headers, secret `args`, Bearer tokens, and JWTs are redacted before display or export. See [SECURITY.md](SECURITY.md) and [PRIVACY.md](PRIVACY.md).
- **Local verification & ecosystem**: Run `pnpm run check` for lint, version sync, typecheck, unit tests, and 11-language README sync. See [docs/compatibility.md](docs/compatibility.md) and [docs/family.md](docs/family.md).

<!-- automd:footer -->
See [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md), and [CHANGELOG](CHANGELOG.md). Licensed under [Apache-2.0](LICENSE).
<!-- /automd:footer -->
