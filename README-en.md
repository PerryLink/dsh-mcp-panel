<div align="center">

<a href="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png"><img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png" width="100%" alt="dsh-mcp-panel real screenshot: Plugins -> MCP in the DSH Web GUI — the c2-demo server Connected with 2 Tools; expanded it shows Source: MCP manager, status fields, the stdio target and the tool inventory"></a>

*Real capture (2026-12-13, DSH Web GUI at 1440×900): rendered by the real dsh-mcp-panel, with the server supplied by the official MCP manager. The previous dual-theme illustrative hero is retained at `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp`.*

# dsh-mcp-panel

Current version `0.7.6`.

**Inspect, manage, and trial-call MCP servers from one Plugins page — live status, official Settings writes, OAuth and honest diagnostics.**

The management console for the official DeepSeek Harness MCP client: inspect live status, manage servers in **Plugins → MCP**, handle OAuth, and trial-call tools instead of hand-writing YAML.

Last verified on DeepSeek Harness `dsh-v0.3.0-rc.4` (2026-12-18).

[Install](#three-step-setup) · [Configuration](#configuration) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.2%20%3C0.4.0-4B67B4?style=flat-square&labelColor=2B3245)](#compatibility)
[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%5E24.22%20%7C%7C%20%3E%3D26.13-339933?style=flat-square&labelColor=2B3245)](#compatibility)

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

<sub>Official repository maintained by PerryLink: <https://github.com/PerryLink/dsh-mcp-panel> (Gitee is a mirror). Community plugin, not affiliated with DeepSeek.</sub>

## What it is

The official MCP manager and client are the bridge: the 0.3 manager owns a `config.servers` set, and each manager entry or standalone `@deepseek-ai/dsh-mcp-client` row connects the transport, syncs tools, and registers `mcp__<server>__<tool>` names. `dsh-mcp-panel` is the console on top — it reads facts from `ctx.mcpManager`, the tool registry, and the loader, subscribes to `mcp-manager/status` for live transitions, and edits manager entries through the official **Settings** service (`config.servers`). Legacy client rows keep the `cordis.patch.yml` fragment workflow. Writes are **off by default**; when explicitly enabled they still pass owner-only checks and one-shot preview tokens, while legacy patch writes additionally keep the consent gate, backups, loader re-verification, and rollback. Transport and MCP protocol stay with the official implementation.

The panel is a runtime and configuration view: per-server transport, target, tool count, connection status, waiting/failure reasons, OAuth state, last error, reconnect count, and bounded connection history, plus health diagnostics, a Resources browser, a schema-aware tool trial console, batch probe/restart, a diagnostics summary, and a credential-template helper. Manager-owned config entries are editable; manager server rows and plugin registrations remain owned by their respective layers.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%" alt="dsh-mcp-panel structure: the read channel on the left collects facts from the loader, the tool registry and live manager status, aggregates and redacts them into the snapshot served to /mcp and the Plugins page; the write channel uses the official Settings service for manager entries and an append-only fragment path for legacy client rows; the top band returns applied configuration through the loader">
</picture>

## Three-step setup

1. **Install** (pick one channel):

   ```sh
   # git channel (latest main; equivalent to git+https://github.com/PerryLink/dsh-mcp-panel.git)
   dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
   # npm channel (published releases)
   dsh plugin --profile web add dsh-mcp-panel
   # tarball channel: pnpm pack in this repo, then
   dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz
   ```

   On the git channel the `prepare` script builds with production dependencies only (`typescript` and `tsdown` are regular `dependencies` on purpose).

2. **Restart and confirm the profile row is mounted**:

   ```sh
   dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
   ```

   The defaults are usable as-is; `cordis.patch.yml` documents each key inline, and the configuration table below lists every key.

3. **Open the panel or run a command**:

   Open **Plugins → MCP**, or run:

   ```text
   /mcp
   /mcp everything tools
   /mcp everything health
   /mcp everything probe
   /mcp everything restart
   /mcp everything call echo '{"message": "hi"}'
   ```

**Uninstall**: remove the `mcp-panel` row from `cordis.patch.yml` (the web surface hot-reloads it), delete the package from the profile's `node_modules`, and verify with `dsh web --dump-config` that no `mcp-panel` row remains.

<details>
<summary>Install from the DSH Desktop market</summary>

Every PerryLink plugin is listed in the built-in DSH Desktop market: **Market → Sources → Add source → paste** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ select**. Installation still requires the market's npm identity check and your confirmation.

</details>

## Core capabilities

`dsh-mcp-panel` is the experience layer on top of the official MCP client: live manager status, Settings-native manager writes, reversible legacy patch writes, OAuth actions, credential templates, and a schema-aware trial console.

- **`/mcp` command** — one row per server: transport, target, tool count, connection status (manager first, with the legacy `mcp/status` seam as fallback; `unknown` when unobserved), last error, reconnect count — model-readable, session-log reconstructable, five output languages.
- **`/mcp <server> tools`** — model-visible `mcp__*` tool names and descriptions.
- **`/mcp <server> health`** — derived self-heal suggestions (ENOENT → missing dependency, ECONNREFUSED, timeouts, 401/403/404, DNS, rate limit, reconnect exhaustion…); exit code / stderr tail honestly labeled *pending upstream support* until the client exposes them.
- **`/mcp <server> disable` / `enable`** — turn one server row off or back on without editing the profile patch by hand.
- **`/mcp <server> restart`** — restart a manager-owned server through the official manager.
- **`/mcp <server> probe`** — one connectivity probe for that server (background job; manager, streamable-http, and stdio).
- **`/mcp <server> call <tool> [json]`** — trial-call through the **official tool pipeline** (`ctx.tools.execute()`); pre-execute permission policy, approval, guards, and post-execute all apply.
- **Plugins → MCP tab** — status cards with badges, diagnostics, OAuth, probes, server CRUD, a tool trial console, connection history, batch probe/restart, and a diagnostics summary action.
- **Manager-native CRUD** — add/edit/enable/disable/remove `config.servers` entries through the official Settings service, including OAuth, startup/close/reconnect delays, revision-bound preview tokens, and conflict detection. Manager server rows registered by plugins stay read-only.
- **On-demand visibility** — manager-probe tool names that are not loaded yet are listed on the server card; the trial console also shows output schemas and a recent-call history.
- **Legacy client-row CRUD** — add/edit/remove forms → `insert` for add and id-targeted overrides (`- id:` + `name:` + `disabled:`/`config:`) for edit/remove → clipboard copy, or, once writes are explicitly enabled, a token-bound write behind a consent gate (automatic backups, loader re-verification, rollback on failure).
- **OAuth and credentials** — open an authorization page, cancel an attempt, or sign out for manager OAuth servers; env/header values may reference `${credential:REF}` and the manager editor can store a reference value through the official credentials service (only the reference name is shown).
- **Resources browse** — read-only resource listing, template listing, and URI reads through the official `list_mcp_resources` / `list_mcp_resource_templates` / `read_mcp_resource` tools (bridged by the shipped `@deepseek-ai/dsh-mcp-resources` service); results are shown in the tab only, never in model context.
- **Recommended directory** — a built-in community MCP server catalog (filesystem, git, github, fetch, playwright…); `catalogEntries` appends/overrides entries, and `catalogToConfigInput` turns one into a one-click add.
- **Config import/export** — `exportConfigs()` serializes manager entries and legacy server rows to a versioned JSON document (a `!!js` row exports as `null` with a reason); `importPreview()` parses legacy `add` fragments and `importManagerPreview()` turns manager entries into add operations.
- **Tool trial console** — server → `mcp__*` tool → JSON args → canonical JSON result + rendered content; shows the input schema, can fill example arguments, and estimates context cost; capped by `trialMaxResultChars`; panel-only, never model context.
- **UI languages** — the Plugins-page dictionaries cover every host language (zh, en, ja, es, fr, de, ru, pt); `/mcp` output supports en, zh, es, pt, and hi.

### Commands & tools surface

| Surface | Kind | Notes |
|---|---|---|
| `/mcp` | command | Per-server status row; model-readable and log-reconstructable |
| `/mcp <server> tools` | command | Model-visible `mcp__*` tool names + descriptions |
| `/mcp <server> health` | command | Derived self-heal suggestions from sanitized error text |
| `/mcp <server> disable` / `enable` | command | Toggle one server row in the profile patch |
| `/mcp <server> restart` | command | Restart a manager-owned server |
| `/mcp <server> probe` | command | One connectivity probe (background job; manager/streamable-http/stdio) |
| `/mcp <server> call <tool> [json]` | command | Trial-call through the official tool pipeline |
| `mcp_probe` | tool | Optional connectivity probe (background job; manager/streamable-http/stdio) |
| Plugins → MCP tab | UI slot | Status cards, manager/legacy CRUD, OAuth, batch actions, and the tool trial console |
| `mcpPanel` Typert Remote | service | Snapshot, manager/patch previews and writes, OAuth, and credential commands |

### Examples

![dsh-mcp-panel: real UI animation (Plugins -> MCP panel in the DSH Web GUI)](https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-demo-real.gif)

*Real UI animation (not a mockup, not synthetic): a capture of the DSH Web GUI's Plugins -> MCP panel expanding the `c2-demo` server owned by the official MCP manager, showing `2 Tools` and the tool inventory (2026-12-13, 960x540, 10 fps, 7.7 s; captured before the 0.7 write/OAuth controls).*

These are the plugin's real entry points; install once, then call one.

**Detailed example** — command `/mcp github tools`, output:

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

*Observed from `plugins/dsh-mcp-panel/tests/command.spec.ts:99-110; renderer at src/command.ts:352-360`*

**Failure branch** — input:

```text
/mcp nope tools
```

Output:

```text
Unknown MCP server "nope" (configured: github)
```

*Observed from `plugins/dsh-mcp-panel/src/command.ts:104-105; plugins/dsh-mcp-panel/tests/command.spec.ts:152-157`*

**Brief examples**: `/mcp <server> tools` · `/mcp <server> health`

## Architecture: official client = bridge, this plugin = console

[`@deepseek-ai/dsh-mcp-manager`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-manager) (the 0.3 standard profile) and [`@deepseek-ai/dsh-mcp-client`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-client) (standalone/legacy rows) are the **only bridge**: the manager owns `config.servers`, and the client connects the transport, syncs tools, and registers `mcp__<server>__<tool>` names. This plugin never replaces them — it is the **experience layer on top**:

```text
                    ┌────────────────────────────────────────────┐
profile            │  cordis.yml / cordis.patch.yml             │
 composition        │   - id: mcp                                 │
 (manager row or    │     name: '@deepseek-ai/dsh-mcp-manager'    │
  legacy rows)      │     config: { servers: { … } }              │
                    │   - id: mcp-github (legacy fallback)        │
                    │     name: '@deepseek-ai/dsh-mcp-client'     │
                    │     config: { serverName, transport, … }    │
                    │   - id: mcp-panel                           │
                    │     name: dsh-mcp-panel   ◄── this plugin   │
                    └───────────────┬────────────────────────────┘
                                    │
        ┌───────────────────────────┴───────────────────────────┐
        │                                                        │
   ┌────▼──────────────┐        ┌───────────────────────────┐    │
   │ @deepseek-ai/dsh- │        │ dsh-mcp-panel (console)   │    │
   │ mcp-manager/client│        │                           │    │
   │ • transport       │        │ • /mcp command            │    │
   │ • tool sync       │        │ • Plugins → MCP tab:      │    │
   │ • mcp__* tools    │◄──────►│   CRUD, OAuth, trial      │    │
   │ • lifecycle/oauth │ status │ • health diagnostics      │    │
   └───────────────────┘        │ • probes, capabilities    │    │
                                └───────────────────────────┘    │
```

Data-source priority: the official MCP manager (`ctx.mcpManager`, including `config.servers` and plugin registrations, with live status from `mcp-manager/status` and the `watch` stream) → standalone `@deepseek-ai/dsh-mcp-client` rows (the fallback for older profiles; their status comes from the feature-detected `mcp/status` observability seam — event + `mcpStatus` query service). The empty state distinguishes "no servers configured" from "a manager is composed but this panel cannot read its server API". The tool registry and the loader still supply the tool inventory and config facts. Manager entry writes go through the official Settings service's `config.servers`; legacy client-row writes land in the profile patch layer. All writes are off by default and, once enabled, remain owner-only with one-shot preview tokens; legacy rows additionally keep the consent gate, backups, and verification. Transport and protocol stay untouched.

### Console vs. hand-written cordis.yml

| | Hand-written cordis.yml | dsh-mcp-panel console |
|---|---|---|
| Add a server | Edit YAML, mind indent/quoting | Manager: Settings writes `config.servers`; legacy: patch fragment → **copy** or **write** (off by default; once enabled: token-bound, consent-gated, auto backup) |
| Edit a server | Edit YAML, restart/hot-reload | Manager: form writes through official Settings, preserving untouched secrets; legacy: patch fragment/id-targeted override |
| Remove a server | Delete the row | Manager: real removal from `config.servers`; legacy: `- id:` + `disabled: true` override (re-enableable anytime) |
| See status | Read logs | Badges + waiting/failure reasons + reconnects + last error + bounded history, live manager stream |
| Try a tool | Ask the model to call it | Trial console → official `ctx.tools.execute()` pipeline (permission & approval stay in force) |
| Diagnose failures | Grep logs | `/mcp <server> health` with derived self-heal suggestions |
| Mistakes | Manual revert | Manager writes use Settings revision conflict checks; legacy writes append with timestamped backups and roll back when verification fails |

The manager path is the official Settings service; legacy output remains the `cordis.patch.yml` vocabulary you would write by hand, generated, previewed, and applied safely.

## Configuration

All tunables are Schemastery `Config` fields (changeable from cordis.yml). An id-targeted override replaces the whole row — restate every key you need. `cordis.patch.yml` documents each key inline.

Most-used keys:

| Key | Default | Meaning |
|---|---|---|
| `probeEnabled` | `true` | Register the `mcp_probe` background-job tool (panel-only results) |
| `probeTimeoutMs` | `10000` | Per-probe timeout in ms |
| `outputLanguage` | `en` | `/mcp` output language: `en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | Kill switch: manager Settings writes, legacy patch writes, OAuth start/sign-out, and credential storage all stay off until explicitly set to `true` (read-only status and legacy fragment copy always work) |
| `allowUnattendedWrites` | `false` | Allow settings-page writes with no running agent; `true` trusts every code path on that page |
| `writeVerifyEnabled` | `true` | Re-verify each write against the loader's re-applied state before reporting success |
| `backupCount` | `5` | `cordis.patch.yml` backups retained per write |

<details>
<summary>Full configuration table (16 keys)</summary>

| Key | Default | Meaning |
|---|---|---|
| `probeEnabled` | `true` | Register the `mcp_probe` background-job tool (panel-only results) |
| `probeTimeoutMs` | `10000` | Per-probe timeout in ms |
| `maxProbes` | `10` | Probe records shown in the panel |
| `refreshIntervalMs` | `0` | Suggested panel refresh in ms; `0` = on demand |
| `outputLanguage` | `en` | `/mcp` output language: `en \| zh \| es \| pt \| hi` |
| `passiveProbeEnabled` | `false` | Periodically probe streamable-http servers |
| `passiveProbeIntervalMs` | `60000` | Passive probe interval in ms |
| `trialEnabled` | `true` | Tool trial console (Plugins tab + `/mcp call`) |
| `trialTimeoutMs` | `120000` | Panel-side deadline per trial call in ms |
| `trialMaxResultChars` | `60000` | Cap on the trial result payload in chars |
| `writeEnabled` | `false` | Kill switch: manager Settings writes, legacy patch writes, OAuth start/sign-out, and credential storage all stay off until explicitly set to `true` (read-only status and legacy fragment copy always work) |
| `allowUnattendedWrites` | `false` | Allow settings-page writes with no running agent; `true` trusts every code path on that page |
| `writeVerifyEnabled` | `true` | Re-verify each write against the loader's re-applied state before reporting success |
| `writeVerifyTimeoutMs` | `3000` | Polling budget for write verification in ms |
| `backupCount` | `5` | `cordis.patch.yml` backups retained per write |
| `catalogEntries` | `[]` | User overlay for the recommended server directory: entries append, an entry with the same `id` replaces the built-in one |

</details>

Example override in your profile patch:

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
<summary>Is the connection status live? What is shown when nothing is observed?</summary>

On the 0.3 standard profile, status comes from the official manager's `mcp-manager/status` event and the `ctx.mcpManager.watch` live stream; the panel shows connecting/connected/waiting-credentials/waiting-authorization/failed/disabled phases, waiting reasons, OAuth state, reconnect counts, and last error. Only older profiles without a manager fall back to the feature-detected `mcp/status` seam. Unobserved connection fields read `unknown` / `—`; exit codes and stderr tails stay labeled *pending upstream support* until upstream exposes them.

</details>

<details>
<summary>Does the console rewrite my cordis.patch.yml? What if a write goes wrong?</summary>

Manager entries are written through the official Settings service (`config.servers`), not by rewriting YAML directly, and are also **off by default**. With `allowUnattendedWrites: false`, a Plugins-page write with no running agent needs approval. Legacy `@deepseek-ai/dsh-mcp-client` row writes remain append-only fragments: a profile patch can add a stdio `command` the host spawns, so enabling writes effectively permits code execution, and with a running agent the write must go through `ctx.approval.request` and only `allowed-once` proceeds. Both paths use one-shot preview tokens bound to the operation and revision/TTL, but a token is **not proof of human confirmation** — any code that can preview can obtain one. Legacy writes keep the newest `backupCount` backups and are re-verified against the loader's re-applied state; if the loader did not apply one, the console restores the backup and reports failure. Manager writes rely on the Settings revision conflict check and the official service validation. Fragments always stay copyable.

</details>

<details>
<summary>Does panel content reach model context? Can secrets or headers leak?</summary>

No. Panel content (status cards, CRUD, the trial console, the Resources browser) is shown in the Plugins page only and never enters model context; only `/mcp` output is model-readable and reconstructable from the session log. URL query credentials, userinfo passwords, header values, bearer tokens, and JWTs are redacted before rendering; configured `headers` and env/header **values** never enter any snapshot (the editor sees keys only). Storing a credential sends the value only to the Host's official credentials service, and the UI then shows only the reference name. Manager write previews likewise show preserved values as `***`.

</details>

<details>
<summary>How does it relate to the official mcp-client? Does it replace or interfere with it?</summary>

It does not replace them. The official manager/client own the bridge, connection lifecycle, tool registration, OAuth, and protocol. This plugin reads their status, the tool registry, and the loader; it edits manager `config.servers` through official Settings, calls the official manager OAuth/restart APIs, and writes patch fragments only for legacy rows. It registers no prompt sections and implements no transport, OAuth flow, or MCP protocol of its own.

</details>

## Security boundaries

- **The bridge stays the bridge.** Transport, MCP protocol, and OAuth flows stay in the official manager/client; this plugin starts/cancels/signs out only through the manager's OAuth API.
- **No fake status.** Connection fields without upstream observations read `unknown` / `—`; exit codes and stderr tails are never invented.
- **Writes are off by default, two-step bound, and diagnosable on failure.** Manager writes go through official Settings (`config.servers`) with revision conflict checks and official validation. Legacy writes append generated operations, keep the newest `backupCount` backups, and re-verify against the loader before reporting success; a skipped patch never reads as success.
- **Trust model of the write path.** `writeEnabled` (default `false`) gates manager Settings writes, legacy writes, OAuth start/sign-out, and credential storage. `allowUnattendedWrites` (default `false`) decides whether the Plugins page may write with **no running agent**; with a running agent the write must go through `ctx.approval.request` and only `allowed-once` proceeds — no caller-declared "confirmed" flag is trusted. One-shot preview tokens guarantee that preview and write are the same reviewed operation; they are **not proof of human confirmation**.
- **No prompt injection.** The panel registers **no prompt sections**; its only model-facing text is the two tool/command descriptions.

## Permissions & data

- **Permissions**: the `dshWorkshop` manifest declares `network:outbound` and `native-code:none`.
- **Data**: snapshots never carry config values. Manager entries write through official Settings and legacy rows write append-only patches (both off by default). Credential values go only to the official credentials service; snapshots, previews, and errors show only reference names or `***`. URL query credentials, userinfo passwords, header values, bearer tokens, and JWTs are redacted before rendering.
- **Telemetry**: none. The panel adds no analytics, telemetry, advertising or hosted account, and sends no data to PerryLink. The declared `network:outbound` permission covers the official manager/OAuth and configured MCP endpoints the panel operates through; MCP transport traffic itself belongs to the official manager/client.

## Known limitations

- **Prompt templates & resource subscriptions** are pending upstream support — the official client bridges tools and resources, but not prompts or subscriptions.
- **Exit codes / stderr tails** are labeled *pending upstream support* until the client exposes them.
- **Manager-owned rows and registrations are read-only** — `config.servers` entries are editable; manager server rows and plugin registrations remain owned by their respective layers.
- **Registration-time tool allow/deny policy** — remains with the host/upper policy layer; this panel does not wrap the tool registry or change the official bridge's visible tool set.
- **Connection diagnostics are bounded** — the console never fakes a connection state; unobservable fields read `unknown` / `-1` / `—`; exit codes/stderr tails await upstream exposure.
- **Legacy writes are verified, not guaranteed** — the console re-verifies each legacy write against the loader's re-applied state and restores the backup when it was not applied.

## Compatibility

| Surface | Status |
|---|---|
| Harness | DeepSeek Harness `dsh-v0.3.0-rc.4` (verified 2026-12-18): `engines.dsh >=0.2.2-0 <0.4.0-0`; manager paths are unit-tested and 0.2 compatibility paths remain. |
| Node | `^24.22.3 \|\| >=26.13.1` |
| Platforms | Web GUI (dual-face: host + browser) |
| Model | Any (panel content is not model context; only `/mcp` output is model-readable) |

## Resources & Prompts

Resources ARE bridged upstream: the base bundle mounts `@deepseek-ai/dsh-mcp-resources`, the official client registers each connection's resource provider into `ctx.mcpResources`, and that package owns the three shared tools (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`). The console feature-detects the service and the registered tools, and offers a read-only Resources browser (list / templates / URI read) on every server card — each call runs through the OFFICIAL tool pipeline, and results never enter model context.

MCP **prompt templates** and **resource subscriptions** remain deferred upstream; the capabilities board marks Prompts **pending upstream support**.

## Ecosystem & quality

- [Gitee mirror](https://gitee.com/perrylink/dsh-mcp-panel) (sync mirror; GitHub is canonical)
- [dshfind plugin page](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel) (installs and ranking)
- [OpenSSF Scorecard report](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel) (driven by [.github/workflows/scorecard.yml](.github/workflows/scorecard.yml))
- [dsh-plugin-doctor verification report](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章) (driven by [.github/workflows/plugin-doctor.yml](.github/workflows/plugin-doctor.yml))
- [DSH Market](https://dsh.market/) (listed)
- **1024 store channel**: `npm i -g dsh1024` once, then `dsh1024 plugin --profile web add dsh-mcp-panel` (counts toward the [deepseek1024.com](https://deepseek1024.com) install ranking)
- [Ecosystem knowledge base](https://perrylink.github.io/dsh-plugin-guide/) — measured data, not marketing: plugin development guide · plugin-selection data · maintenance criteria

### Trust Suite

`dsh-mcp-panel` is the MCP visibility/control surface for the PerryLink Trust Suite. It does not itself emit approval or review verdicts; MCP tool calls still pass through the host's approval chain, where the suite's other plugins operate:

- [dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules) and [dsh-auto-review](https://github.com/PerryLink/dsh-auto-review) decide `ask`/`ai` tool calls, including MCP tool calls, on the host's approval seam. The panel does not wrap the tool registry or override their decisions.
- [dsh-audit-log](https://github.com/PerryLink/dsh-audit-log) — append-only hash-chained audit log; with `autoIngest` it records `permissionRules/decision` and `autoReview/verdict` events for verification and export.
- [dsh-review-inbox](https://github.com/PerryLink/dsh-review-inbox) — local human-exception queue for permission-rule asks and auto-review fallbacks.
- [dsh-review-lenses](https://github.com/PerryLink/dsh-review-lenses) — review-view lenses for changes; complementary, not part of MCP status or tool-call adjudication.

Each package is independently installable and optional; the panel does not import, start or require them. Check each repository for its current install/publication status; this is not a claim of a certified end-to-end test.

## Development

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm pack
pnpm run check:readmes
# real-web-profile smoke: pre-seed DSH_VERIFY_HOME with the packed plugin first
DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json \
  DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs
```

`pnpm run typecheck` resolves the local harness checkout's fresh type faces through tsconfig `paths`, while `typecheck:ci` resolves the npm-published `0.3.0-rc.4` faces; both must stay green. `scripts/verify-headless.mjs` boots the real web profile and prints the exact `/mcp` output. Releases: `node scripts/release.mjs <x.y.z>` runs the full gate, commits, and tags `v<x.y.z>` locally (never pushes).

The README images are generated programmatically by [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) (Pillow draws the hero, the SVG flow is hand-written): the hero writes `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp`, the structure figure writes `docs/assets/dsh-mcp-panel-flow-v5-{light,dark}.svg`, and it is safe to re-run. Since 2026-12-13 the hero is a real screenshot, [`docs/assets/dsh-mcp-panel-hero-real.png`](docs/assets/dsh-mcp-panel-hero-real.png) (DSH Web GUI 0.3.0-rc.1, 1440×900); since 2026-12-13 the demo animation is likewise a real UI capture, [`docs/assets/dsh-mcp-panel-demo-real.gif`](docs/assets/dsh-mcp-panel-demo-real.gif) (same capture, 960x540, 10 fps, 25 frames), and the older dual-theme hero webp files and the previous synthetic demo are retained as illustrative mockups.

Topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `deepseek`, `cordis`, `mcp`, `mcp-client`, `observability`, `panel`

## Family & thanks

This project is part of the DeepSeek Harness plugin family from [PerryLink](https://github.com/PerryLink) (all Apache-2.0). If it is useful, **a star helps the next person find it** — nothing is gated behind it.

- [@PerryLink](https://github.com/PerryLink) — creator and maintainer.
- [@xiaoyuyu6420](https://github.com/xiaoyuyu6420) — diagnosed the missing client devDependencies behind clean-checkout build failures (PR #5).
- [@feiler0](https://github.com/feiler0) — contributed the stdio MCP server probe (one MCP initialize handshake over stdin/stdout) (PR #7, merged as PR #15).

<details>
<summary>Expand all plugins</summary>

| Plugin | Status |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 FROZEN — see the repo README |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 RETIRED — see the repo README |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 FROZEN — see the repo README |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 FROZEN — see the repo README |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 FROZEN — see the repo README |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 FROZEN — see the repo README |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** | 🧊 FROZEN — see the repo README |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 FROZEN — see the repo README |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 FROZEN — see the repo README |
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
| **[dsh-memento](https://github.com/PerryLink/dsh-memento)** | 🧊 FROZEN — see the repo README |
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
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 FROZEN — see the repo README |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** | 🧊 FROZEN — see the repo README |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 RETIRED — see the repo README |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 RETIRED — see the repo README |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## License

[LICENSE](LICENSE) (Apache License 2.0) © 2026 dsh-mcp-panel contributors

<p align="center"><sub>Apache-2.0 · Community plugin, not affiliated with DeepSeek.</sub></p>
