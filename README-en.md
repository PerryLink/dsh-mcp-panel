# dsh-mcp-panel

[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-mcp-panel?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel?ref=badge)

**Manage MCP server CRUD, OAuth, health diagnostics, and isolated tool trials from one Plugins page — honest status, reversible writes.**
*把 MCP 服务器的增删改和工具试用收进一个设置页——状态诚实、写入可逆。*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verified `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Community plugin, unaffiliated with DeepSeek · [简体中文](README.md) | English
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm total downloads: **53,336** (2026-08-14 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-08-14:2026-12-21/dsh-mcp-panel); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile web add dsh-mcp-panel
```

![Real screenshot of dsh-mcp-panel in DSH Web GUI Plugins -> MCP showing manager-owned c2-demo connected with 2 tools and read-only details](docs/assets/dsh-mcp-panel-hero-real.png)

## Overview

The official `@deepseek-ai/dsh-mcp-manager` (0.3 standard profiles) and `@deepseek-ai/dsh-mcp-client` (standalone rows) remain the sole MCP bridge layer. `dsh-mcp-panel` sits cleanly on top as an operator console and `/mcp` command surface: it reads live state from `ctx.mcpManager` and `mcp-manager/status`, edits `config.servers` through official Settings, triggers OAuth actions, browses read-only Resources, and trials tools through the official `ctx.tools.execute()` pipeline; since `0.8.0`, it also detects MCP Apps (`SEP-1865` / `ui://`) capabilities.

![Real UI animation of dsh-mcp-panel in DSH Web GUI expanding the manager-owned server card and displaying its 2 tools](docs/assets/dsh-mcp-panel-demo-real.gif)

> **Note:** Both write paths (manager Settings and legacy client-row patches) are off by default (`writeEnabled: false`); read-only observability, diagnostics, and legacy snippet copy work out of the box.

## Quick Start

```sh
# 1. Install (choose one)
dsh plugin --profile web add dsh-mcp-panel
# or git channel: dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
# or local tarball: dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz

# 2. Verify the profile row is mounted
# macOS / Linux
dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
# Windows PowerShell
dsh --profile web --dump-config | Select-String 'id: mcp-panel' -Context 0,3
```

> **Credential boundary**: Official MCP server headers managed by `@deepseek-ai/dsh-mcp-manager` use DSH's native `${credential:REF}` syntax; community bridge plugins in this ecosystem use `dsh-keyseam` (`perrylinkSecret`). Do not mix the two schemes.

Open **Plugins → MCP**, or run `/mcp`:

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything restart
/mcp everything call echo '{"message": "hi"}'
```

> **Tip:** You can also browse and install from DSH Desktop Market by adding catalog source `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json`. Remove with `dsh plugin --profile web remove dsh-mcp-panel`.

### Permissions, Network & Cost at a Glance

| Item | Details |
|---|---|
| **Local permissions** | `network:outbound`, `native-code:none`; operates only on official `ctx.mcpManager` / Settings or append-only legacy patch fragments (writes off by default) |
| **Model & context** | Registers zero persistent model tools and zero system-prompt blocks; Resources and tool trial outputs stay in the UI and never enter model context |
| **External calls & cost** | `Free`; communicates only with user-configured MCP servers and official OAuth/manager endpoints, zero telemetry |
| **Uninstall** | `dsh plugin --profile web remove dsh-mcp-panel` |

## Core Capabilities

- **Live Status & Health Diagnostics**: Shows transport, target, tool count, connection phase, reconnect count, and bounded history per server; `/mcp <server> health` derives actionable hints for ENOENT, ECONNREFUSED, timeouts, 401/403/404, DNS, and rate limits.
- **Manager Native CRUD & Legacy Fallback**: Edits `config.servers` via official Settings with OAuth, startup/close/reconnect settings, preview tokens, and revision conflict checks; legacy `dsh-mcp-client` rows support snippet copy or reversible append-only writes with automatic backup and loader re-verification.
- **OAuth & Credential References**: Start, cancel, or sign out of manager OAuth flows; env/header fields support `${credential:REF}` stored through the host credentials service with redacted previews.
- **Schema-Aware Tool Trial Console**: Invokes `mcp__*` tools via `ctx.tools.execute()` (honoring host permission and approval chains) with schema inspection, sample payloads, and context-cost indicators.
- **Recommended Catalog & Import/Export**: Ships a curated MCP server catalog (`catalogEntries` overridable) plus `exportConfigs()`, `importPreview()`, and `importManagerPreview()`.

## How It Works

![dsh-mcp-panel architecture diagram showing read path from loader, tool registry, and live manager status to /mcp and UI, plus gated Settings and legacy patch write paths with backup and loader verification](docs/assets/dsh-mcp-panel-flow-v5-light.svg)

Data-source precedence always prefers `ctx.mcpManager` (`config.servers`, plugin-registered servers, and `mcp-manager/status` live stream) and falls back to standalone `@deepseek-ai/dsh-mcp-client` rows only when no manager is present. Empty states distinguish "no servers configured" from "manager present but API unreadable."

| Task | Manual `cordis.yml` | `dsh-mcp-panel` Console |
|---|---|---|
| Add / edit server | Hand-edit YAML indentation | Settings-backed form for manager rows (preserves untouched secrets); copyable or reversible patch fragments for legacy rows |
| Diagnose failures | Grep logs manually | Live status badges, wait/failure reasons, reconnect counts, and `/mcp <server> health` hints |
| Trial a tool | Spend model context | Isolated trial console over official `ctx.tools.execute()` without polluting model context |
| Recover mistakes | Manual file restore | Settings revision checks for manager rows; `backupCount` timestamped backups with auto-rollback for legacy rows |

## Commands, Tools & UI

### Surface Inventory

| Surface | Kind | Description |
|---|---|---|
| `/mcp` | Command | One-line status per server; model-readable and session-log reconstructible |
| `/mcp <server> tools` | Command | Model-visible `mcp__*` tool names and descriptions |
| `/mcp <server> health` | Command | Self-healing hints derived from redacted error text |
| `/mcp <server> disable` / `enable` | Command | Disable or re-enable a server row |
| `/mcp <server> restart` | Command | Restart a manager-owned server |
| `/mcp <server> probe` | Command | Background connectivity probe (manager / streamable-http / stdio) |
| `/mcp <server> call <tool> [json]` | Command | Trial tool call through the official tool pipeline |
| `mcp_probe` | Tool | Optional background connectivity probe (`probeEnabled`) |
| **Plugins → MCP** | Web UI | Status cards, CRUD, OAuth, batch probe/restart, Resources browser, and tool trial console |
| `mcpPanel` | Typert Remote | Snapshot, manager/patch preview & apply, OAuth, and credential actions |

### Example Output

Running `/mcp github tools`:

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

Unknown server error branch `/mcp nope tools`:

```text
Unknown MCP server "nope" (configured: github)
```

## Configuration

All knobs are Schemastery `Config` fields configurable in `cordis.patch.yml`. The 7 most common keys are listed below; see [docs/configuration.md](docs/configuration.md) for all **16 keys** and a full patch example.

| Key | Default | Meaning |
|---|---|---|
| `probeEnabled` | `true` | Register the `mcp_probe` background probe tool (panel-only results) |
| `probeTimeoutMs` | `10000` | Single probe timeout in ms |
| `outputLanguage` | `en` | `/mcp` output language: `en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | Master write switch required for Settings edits, legacy patches, OAuth start/sign-out, and credential saves |
| `allowUnattendedWrites` | `false` | Allow Settings-page writes with no running agent (`true` trusts same-page code) |
| `writeVerifyEnabled` | `true` | Re-verify every write against reloaded loader state before reporting success |
| `backupCount` | `5` | Number of `cordis.patch.yml` backups kept per write |

## Security Boundaries, Permissions & Limitations

- **Best fit**: Operators who want centralized MCP health observability, safe Settings-backed server CRUD, OAuth controls, and isolated tool trials inside DSH Web GUI and `/mcp`.
- **Non-goals**: Does not replace official MCP client/manager transports or protocols, does not wrap the tool registry or bypass host approvals, and never exposes plaintext secrets.
- **Write trust model**: `writeEnabled` defaults to `false`; when an agent is active, writes require `ctx.approval.request` (`allowed-once` only). Preview tokens bind preview to apply but do not prove human consent.
- **Redaction & privacy**: URL query credentials, userinfo passwords, header values, Bearer tokens, and JWTs are redacted before rendering; snapshots expose only keys, credential refs, or `***`. See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).
- **Known limitations**: MCP prompt templates and resource subscriptions await upstream bridge support; exit codes and stderr tails are marked *awaiting upstream* until exposed; manager-owned and plugin-registered rows stay read-only; legacy writes targeting rows outside the profile patch auto-rollback and report failure.

## Compatibility

| Dimension | Status |
|---|---|
| **Host** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (verified on `v0.4.0-rc.1`; retains 0.2 standalone fallback; see [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `>=24.9.0 <25 || >=26.13.1` (host runtime line `^24.22.3 \|\| >=26.13.1`) |
| **Platform** | Web GUI (Host + browser); UI covers 8 host locales, `/mcp` supports 5 output languages |
| **Models** | Any (panel views never enter model context; only `/mcp` output is model-visible) |

## Extensions & Advanced

- **Resources & Prompts**: Feature-detects `@deepseek-ai/dsh-mcp-resources` (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`) to provide read-only per-server resource browsing without entering model context. Prompts and subscriptions await upstream support.
- **Trust Suite Interoperability**: Works optionally alongside [dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules), [dsh-auto-review](https://github.com/PerryLink/dsh-auto-review), [dsh-audit-log](https://github.com/PerryLink/dsh-audit-log), and [dsh-review-inbox](https://github.com/PerryLink/dsh-review-inbox) with zero hard dependencies; all MCP tool calls pass through the host approval chain.

## FAQ

1. **Is connection status live, and what shows when unobserved?**
   On 0.3 standard profiles, status streams live from `ctx.mcpManager` and `mcp-manager/status`. Unobserved fields honestly display `unknown` / `—` (`statusSource: 'derived'`) rather than guessing.
2. **Can the console corrupt my `cordis.patch.yml`?**
   Manager entries write through official Settings `config.servers` with revision conflict checks; legacy rows append only, keep `backupCount` backups, and auto-rollback if loader verification fails.
3. **Do trial results or secrets leak into model context?**
   No. Panel views, Resources browsing, and trial outputs never enter model context; credentials are sent only to the host credentials service and redacted everywhere else.
4. **Does it replace or interfere with the official `mcp-client`?**
   No. Transports, tool sync, and OAuth protocols remain entirely in the official manager/client.

## Ecosystem & Interoperability

- Distribution & guides: [Gitee Mirror](https://gitee.com/perrylink/dsh-mcp-panel) · [dshfind](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel) · [DSH Market](https://dsh.market/) · [Plugin Guide](https://perrylink.github.io/dsh-plugin-guide/)
- Full catalog of all 99 PerryLink plugins: [Plugin Family](docs/family.md).
- Credits: [@PerryLink](https://github.com/PerryLink) (creator & maintainer), [@xiaoyuyu6420](https://github.com/xiaoyuyu6420) (PR #5 client build diagnostics), [@feiler0](https://github.com/feiler0) (PR #7/#15 stdio MCP probe).

## Development & License

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run check:readmes && pnpm pack
```

- Real Web profile smoke: `DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs`
- Local release gate: `node scripts/release.mjs <x.y.z>`

<!-- automd:footer -->
See [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md), and [CHANGELOG](CHANGELOG.md). Licensed under [Apache-2.0](LICENSE).
<!-- /automd:footer -->
