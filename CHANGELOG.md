# Changelog

## [0.8.2] - 2027-01-02

- Docs: standardize the 11-language READMEs, market docs, and documentation gate.
- Release: patch version bump.

## [0.8.1] - 2026-12-31

### Security

- Redact sensitive CLI arguments (`--token`, `--api-key`, `--password`, `KEY=VALUE`, credential URLs, and key prefixes) and secret-like environment values when exporting MCP configurations.

### Changed

- Standardize 11-language READMEs with version-sync lines and upgrade the README sync gate to 11 languages.

## [0.8.0] - 2026-12-31

- Feature: add MCP Apps (`SEP-1865` / `ui://`) capability detection (`src/mcp-apps.ts`) to surface interactive UI-capable MCP servers alongside live status and tool trials.

## [0.7.11] - 2026-12-27

- Compatibility: support DeepSeek Harness `0.4.0-rc.1` and Node `>=24.9.0 <25 || >=26.13.1`.

## [0.7.10] - 2026-12-24

- Compatibility: align with DeepSeek Harness 0.4.0-alpha.1 (`dsh-v0.4.0-alpha.1`); refresh devDependencies/toolchain pins, append-only peer/engines clauses, and the five-language README verification stamps.

## [0.7.9] - 2026-12-24

### Changed

- fix(compat): probe Cordis 0.4.0 colon key remote:mcpManager before legacy dot key

## [0.7.8] - 2026-12-23

- Maintenance release: sync the latest repository state, metadata and documentation.

## [0.7.7] - 2026-12-21

- Maintenance release: sync the latest repository state, metadata and documentation.

## [0.7.6] - 2026-12-20

### Fixed

- **MCP tab no longer crashes on DSH Desktop 0.3.0-rc.4 (#70).** `watchManager` read `remote.mcpManager` through the strict Cordis remote proxy inside a scope that only injected `remote.mcpPanel`, throwing `Cannot get property "remote.mcpManager" without inject` while the tab mounted and leaving the pane blank. The optional manager namespace is now read through `scope.get('remote.mcpManager')`; profiles without `mcp-manager` still render the legacy-row view. A strict-scope regression test covers the optional read path.

## [0.7.5] - 2026-12-20

- Add v2 modules, tests and main-entry wiring.

## [0.7.4] - 2026-12-19

### Fixed

- `PROBE_CLIENT_INFO.version` now follows the package version. The v0.7.3 tag's release gate failed on the stale 0.7.2 constant, so 0.7.3 was never published; 0.7.4 carries the same docs changes with the version tripwire satisfied.

## [0.7.3] - 2026-12-19 (not published)

### Docs

- Add an explicit "Telemetry: none" statement to Permissions & data and the Trust Suite closed-loop links (permission-rules, auto-review, audit-log, review-inbox, review-lenses), without claiming the panel emits verdicts.
- Align `docs/compatibility.md` with the pinned 0.3.0-rc.4 devDependencies and the CI matrix (rc.4 included).

## [0.7.2] - 2026-12-18

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.4 and refresh the README verification stamps; devDependencies/toolchain pins are aligned to 0.3.0-rc.4 (engines.dsh/peers only append >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.7.1] - 2026-12-17

### Changed

- Rebaseline to DeepSeek Harness 0.3.0-rc.3 (Cordis 4.2.1): refresh devDependencies, compatibility list, compat matrix, compatibility docs, version-sync gate and lockfile. The probe `clientInfo.version` tracks the package version; no runtime behavior changes.

## [0.7.0] - 2026-12-15

### Added

- **Manager-native configuration.** Manager `config.servers` entries are now editable through the official Settings service: add, edit, enable/disable, and true removal (`unset` paths), with revision-bound one-shot preview tokens, the existing write switch, consent gate, and owner-only Remote checks. Legacy `@deepseek-ai/dsh-mcp-client` rows keep the append-only patch workflow.
- **Live manager status.** `mcp-manager/status` transitions are observed on the Host and streamed to the client through `mcpManager.watch`, so the panel follows reconnects, waiting-for-credentials/authorization, failures, and cleanup states without a manual refresh. Server cards show a bounded transition history.
- **OAuth controls.** Manager-owned OAuth servers expose start/cancel/sign-out actions with backend-sourced authorization URLs and sanitized status; start/sign-out need `writeEnabled`, cancel is always available.
- **Credential helper.** Store `${credential:REF}` values through `ctx.credentials` from the manager editor; reveal only the reference. The snapshot and preview still mask raw values.
- **Restart and batch operations.** Restart a manager server, probe every visible server, restart every visible manager config entry after confirmation, and copy a secret-free diagnostics summary.
- **Richer trial and visibility.** Tool cards expose input/output schemas with an example-argument helper and estimated context cost; on-demand servers list the tool names reported by the latest manager probe, and the trial console keeps the recent call history.
- **Manager-aware export/import APIs.** `exportConfigs()` includes manager entries; `importManagerPreview()` turns them into manager add operations while preserving enabled intent.
- **UI languages.** The settings tab now ships dictionaries for all host languages (ja, es, fr, de, ru, pt) in addition to zh/en.

### Changed

- `/mcp` status comes from the manager's typed lifecycle first; legacy standalone rows use the feature-detected `mcp/status` event/query seam when present. Unobserved fields remain `unknown`/`—`.
- Manager status and OAuth fields are surfaced through the aggregate with explicit waiting reasons, terminal failures, `configured` cleanup records, reconnect counters, and observed timestamps.
- The `mcp_probe` tool and panel probe share one manager-first path and support manager-owned, streamable-http, and stdio servers.
- `writeEnabled` now gates manager Settings writes, the legacy patch writes, OAuth start/sign-out, and credential storage; `allowUnattendedWrites` applies to manager Settings writes as it did to patches. OAuth cancel and read-only snapshot access do not require writes.
- The Plugins-page path and compatibility verification were refreshed for DSH 0.3.0-rc.2; the compat matrix now exercises 0.3.0-rc.2 alongside the 0.2 lines.

### Fixed

- New-server forms no longer initialize untouched optional numeric fields with the string `undefined`; add operations now preview cleanly for both manager and legacy rows.
- Legacy row validation now carries explicit `failOnStartupError: false` and `reconnectEnabled` booleans, so the editor can turn reconnection on and fail-fast off.
- Nested `reconnect.*` merge fields are read from the correct layer when editing a row.
- `diag_<hyphenated-code>` diagnostic labels now resolve against camelCase locale keys.
- Manager Settings previews never round-trip raw env/header values; preserved values stay Host-side and render as `***`.

### Security

- Manager config writes, OAuth start/sign-out, credential storage, restarts, probes, and legacy writes are owner-only; read-only status remains available to viewers.
- Credential values cross the owner-only Remote only toward the Host and are never returned in snapshots, previews, errors, or diagnostics.

### Verification

- Packed `dsh-mcp-panel-0.7.0` and installed it into a fresh DSH 0.3.0-rc.2 web profile: the row mounted, the `mcpPanel/status` Typert descriptor registered, `/mcp` returned the honest empty state, and the optional manager smoke previewed an add against Settings namespace `mcp-manager` without leaking env values.
- Local gate: 266 tests, 0 lint warnings, local and registry typechecks, build, self-contained/artifact checks, README/version sync, and coverage all pass.

## [0.6.46] - 2026-12-15

### Fixed

- Security, correctness, documentation, and DSH 0.3.x compatibility fixes from the 2026-12-14 audit; peer dependencies aligned to the 0.3 line.

## [0.6.45] - 2026-12-13

### Changed

- Docs/assets: the demo is now a **real UI animation** (960×540, 10 fps, 7.7 s) captured from the DSH Web UI; the old synthetic GIF stays archived as illustrative. No code change.

## [0.6.44] - 2026-12-13

### Changed

- **The README hero is now a real DSH Web UI screenshot.** `docs/assets/dsh-mcp-panel-hero-real.png` (1440x900) captures the real Plugins -> MCP tab on DeepSeek Harness 0.3.0-rc.1: the manager-owned `c2-demo` server is `Connected` with `2 Tools`, and the expanded card shows `Source: MCP manager`, the status fields, the `stdio node /tmp/mcp-c2-server.mjs` target, the read-only manager notice and the `echo`/`now` tool inventory. All five READMEs show that capture as the hero; the earlier dual-theme hero webp files and the animated demo are retained and still labelled illustrative. `capture.json`/`screenshots.json` now record the real capture (environment, commands, selectors, assertions) alongside the retained illustrative assets. No code/API change.


## [0.6.43] - 2026-12-13

### Fixed

- **The panel is no longer an empty shell on the standard 0.3 profile (C2, P0).** Server data now comes from the official MCP manager first: `ctx.mcpManager` (its `config.servers` entries, its `list()` status views, and plugin registrations) is the primary source, and `@deepseek-ai/dsh-mcp-manager/server` Loader rows enrich registered entries when the service does not expose their config. Standalone `@deepseek-ai/dsh-mcp-client` Loader rows are now the FALLBACK for profiles without a manager; a name declared by both sources renders once from the manager. The Settings MCP tab and `/mcp` therefore list the servers configured in the default web/SDK profile (name, authoritative status badge, tool count, enabled/disabled, on-demand toolLoading note) instead of claiming nothing is configured.
- **Manager-owned servers probe through the manager.** The panel probe action and `/mcp <server> probe` call `ctx.mcpManager.probe` for manager-owned servers (credential templates and OAuth resolve exactly as for the live instance) instead of rejecting them as "not configured".
- **Honest empty states.** The snapshot now carries `sources { manager, managerReadable, managerServerCount, loaderServerCount }`; the tab distinguishes "no MCP servers configured" from "an MCP manager is composed but its server API is unreadable by this panel version" (the latter asks the user to use the host MCP settings or upgrade), and `/mcp`'s no-server text names both sources.
- **No fabricated CRUD targets for manager rows.** Manager-owned rows are listed read-only (the Edit/Remove actions stay on Loader rows). `/mcp <server> disable|enable` reports that the server is owned by `@deepseek-ai/dsh-mcp-manager` and points at the host MCP settings, instead of emitting a malformed patch.

### Added

- **`toolLoading` on-demand editing (#65).** The server editor exposes the official `toolLoading` policy (`eager` / `on-demand`) for both transports; the choice flows through preview and the token-bound write, and an untouched selector preserves the row's raw value (an absent policy stays absent instead of being rewritten to the default). On-demand rows show their policy in the card's configured-facts line, and a manager-reported connected tool count is displayed even when no tool definitions are registered eagerly.
- **"Open MCP config file" entry (#63).** The MCP tab gains an action that opens the profile patch layer — or, when that layer carries no MCP declarations, the global `$DSH_HOME/cordis.patch.yml` layer — in the platform opener (`explorer.exe` / `open -t` / `xdg-open`). The host picks the file from content it already owns (no caller-supplied path), fails with an actionable message when neither layer exists, and reports which file was opened. This is the retained part of external PR #63; the unattended-write behavior that PR also carried stays out — writes keep the existing default-off, token-bound, consent-gated path.
- Server rows carry their data source (`manager` / `loader` / `registry`) and manager rows report `statusSource: "manager"`; the card details show the source and a read-only manager notice.

### Compatibility

- Hosts without `@deepseek-ai/dsh-mcp-manager` are unchanged: the feature detection falls back to the previous loader-row behavior (including the 0.2.2 `schemas()` tool-registry fallback from 0.6.40).
- Public API addition (backward compatible): `McpPanelSnapshot.sources`, `McpServerView.source`, and the `'manager'` members of the `statusSource` union.

### Tests

- New regression suites: `tests/manager-source.spec.ts` (service-first listing, loader fallback, unreadable manager, manager-backed probe) and `tests/client-manager-render.spec.tsx` (manager row rendering, read-only actions, both empty states); presenter/aggregation fixtures updated for the new snapshot fields.
- **Live-host verification** on DeepSeek Harness `dsh-v0.3.0-rc.1` (isolated `DSH_HOME`, standard `dsh-web-app` profile, one `mcp-manager` `config.servers` entry backed by a local stdio demo server): the MCP tab renders the server as **Connected, 2 Tools**, with `Source: MCP manager`, the two `mcp__` tools, and the read-only manager notice — no "no servers configured" empty state. The same host run clicked **Open MCP config file** and the panel reported `Opened <profile>/cordis.patch.yml`, proving the new Remote descriptor end to end. `/mcp` renders from the same snapshot.

## [0.6.42] - 2026-12-13

### Changed

- Image assets are now labelled as **Illustrative mockup** (frames rendered from real command output, not screenshots): README captions/alt text were corrected, and `capture.json`/`screenshots.json` record the illustrative flag. No code/API change.

## [0.6.41] - 2026-12-13

### Changed

- README language filenames switched from `README.<lang>.md` to `README-<lang>.md` so the npm package page selects `README.md` (npm takes the alphabetically last `README*` file). Five-language switch links, `package.json#files`, and packaging checks were updated accordingly. No code/API change.

## [0.6.40] - 2026-12-13

### Fixed

- **Old hosts list tools again (#68).** `status()` no longer assumes `ctx.tools.getAll()` exists. The panel feature-detects the registry and, on the 0.2.2 host line (`@deepseek-ai/dsh-tools@0.2.2-rc.5`, which exposes `schemas()` only), adapts `ctx.tools.schemas()` to the same minimal name/description face, so the Settings MCP tab and the `/mcp` list render servers and tools again instead of throwing. Current hosts (`getAll()`, 0.2.3-alpha.4+) keep the existing behavior. Regression tests cover the `schemas()`-only, `getAll()`-preferred, and unknown-registry cases.

## [0.6.39] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-rc.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.6.38] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-alpha.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-alpha.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

### Tooling

- **One declared host corridor, one version source.** `engines.dsh` is now the single range `>=0.2.2-0 <0.3.0` (was `>=0.2.0-0 <0.4.0-0 || >=0.2.3-0 <0.3.0-0`), and `engines.node` matches the 0.2.3-alpha.4 host floor (`^24.22.3 || >=26.13.1`). The compat workflow installs the tarball into a scratch profile on both tested lines — `0.2.2-rc.5` (npm latest) and `0.2.3-alpha.4` (npm alpha) — with Node 24. `scripts/check-version-sync.mjs` (`pnpm run check:version`) fails when a README's current version or `dshWorkshop.compatibility.dshVersions` drifts from `package.json`, and `scripts/check-published.mjs` (`pnpm run check:published`, advisory) compares the repository version with the npm `latest` tag. `peerDependencies` ranges are left as-is; the host reads `engines.dsh` alone.

### Security

- **Profile writes are now off by default (P0).** `writeEnabled` defaults to `false`: a generated profile patch can add a stdio `command` that the host spawns, so writing a profile is remote code execution by design. Enable it explicitly with `writeEnabled: true`.
- **Unattended settings-page writes require a second explicit opt-in (P0).** New `allowUnattendedWrites` (default `false`). With a running agent a write must go through `ctx.approval.request` and only `allowed-once` proceeds; the caller-declared `confirmed` flag is gone. With no running agent (settings-page writes happen outside a turn) writes fail closed unless `allowUnattendedWrites: true` — which trusts every code path that can reach the same settings page.
- **Two-step, single-use write tokens (P0).** `previewPatch` now returns a token bound to the canonical RAW fragment (5-minute TTL, single use, burned before the approval prompt and before any file mutation). `writePatch(opJson, token, sessionId)` requires it. The token forces an auditable two-step handshake and binds preview to write; it does **not** prove human confirmation and is documented as such.
- **Structured audit before the append.** Each write logs `mcp-panel.profile-write` through `ctx.logger` with the file, backup path, operation kind, entry id, approval path, token id, ISO timestamp, and session id. A logging failure aborts the append.
- **Previews no longer leak preserved secrets (P1).** Values carried over from the existing row through `keepEnv`/`keepHeaders` render as `***` in the preview response, and a preserved credential-bearing URL renders in its sanitized form; the write path still merges the raw values host-side. Regression tests assert the raw fixture values never appear in a preview.
- **Failed verification rolls the append back (P1).** When the loader does not re-apply a written fragment within `writeVerifyTimeoutMs`, the console restores this write's timestamped backup (or removes a file it created) and reports the rollback result in the error, instead of leaving the fragment on disk.

### Changed

- **Breaking for Remote callers:** the `mcpPanel/writePatch` second parameter is now `token: string` (was `confirmed: boolean`), and `PatchWriteResult.approvalPath` is `'harness-approval' | 'unattended-write'` (was `'harness-approval' | 'interactive-confirmation'`).
- The README security/permission sections in all five languages document the write-path trust model, both switches, and the token's limits.

### Fixed

- **The settings tab follows both host slot lines (#67).** The tab registers into `settings.plugins.tab` when the host declares it (current Desktop line) and falls back to `plugins.tab` (0.2.2/0.2.3 Plugin Manager page). A host that declares neither is watched through `slots.inject`, registers exactly one tab, and swaps a legacy registration for the settings slot as soon as it appears.
- **Controlled inputs keep their value (#62/#64).** The tool filter, resource URI, and env/header row editors capture the input value synchronously before the React state updater runs, so a cleared `event.currentTarget` no longer throws or drops keystrokes.

## [0.6.31] - 2026-11-05

### Changed

- **Host 0.2.2 line support.** devDependencies move from 0.2.1-rc.2 to 0.2.2-rc.1, cordis to 4.1.0 / include 1.1.0 / loader 1.1.0, and schemastery to ~3.19.0 so a single copy resolves against `@deepseek-ai/dsh-llm` 0.2.2. `engines.dsh` appends `>=0.2.2-0 <0.3.0` (append-only) and `engines.node` becomes `^22.19.0 || >=24.9.0`.

### Fixed

- **The tool trial console uses the 0.2.2 batch executor.** `ctx.tools.execute()` now takes `{ calls, signal }` and settles `{ results }`; the trial call builds a one-call batch from the parsed arguments (so the injected `server` argument survives) and projects `results[0].result`. Without this the trial console failed to compile and, at runtime, had no `calls` to dispatch.
- **Tests mount the native executor.** Raw batch execution moved behind a pluggable executor in 0.2.2; the harness, the lifecycle spec, and the loader composition rows mount `@deepseek-ai/dsh-tool-executor-native`.
- Add `@deepseek-ai/dsh-package-manifest`: `@deepseek-ai/dsh-llm` 0.2.2's published types import it but its manifest does not declare it.

## [0.6.29] - 2026-10-19

### Fixed

- **An empty root `cordis.patch.yml` (`[]`) no longer produces invalid YAML after the first MCP server is added (issue #29).** The append writer removes the `[]` sentinel when the file contains only comments plus an empty root list, then appends the first operation. Real rows and comments are untouched; the fresh-file header no longer writes `[]`.

## [0.6.28] - 2026-10-18

### Fixed

- **Build tooling and the subprocess seam are no longer installed twice.** `tsdown`/`typescript` moved to devDependencies, and `@deepseek-ai/dsh-subprocess` moved to peer+dev so the host copy is the only runtime copy. A single checker install no longer pulls a 47 MB build chain through this package.

## [0.6.27] - 2026-10-18

### Fixed

- **`env`/`header` keys are quoted before they enter a generated patch fragment, and control characters are rejected by validation.** The key was interpolated directly as `key:`; a newline could inject a second loader operation instead of staying one map entry. Regression tests cover both validation and rendering.

## [0.6.26] - 2026-10-18

### Changed

- Add a 1280×720 hero and a 960×540, 4-second terminal GIF rendered from the test run; `screenshots.json` is an object array and `capture.json` records the command.

## [0.6.25] - 2026-10-18

### Fixed

- **A timed-out stdio probe now kills the process tree on Windows.** `child.kill()` left the wrapped MCP server and its descendants running; the probe uses `taskkill /T /F` on win32 and still calls `child.kill()` elsewhere (issue #30: orphan processes/GBs of RSS).

All notable changes to this project are documented in this file.

## [0.6.24] - 2026-10-10

### Fixed

- Publish with `npm publish` instead of `pnpm publish`.

  pnpm's publish omits the README and a gitHead from the packument, so the registry
  stored an empty readme and the package page showed no documentation at all.
  Both symptoms are known upstream: pnpm#12966 and pnpm#3373.


## [0.6.23] - 2026-10-10

### Changed

- The README now carries the terminal demo and an animated version of it: the same
  real run, shown assembling line by line. The static image stays as the primary
  one, because a crawler or an assistant can read a PNG and cannot read a GIF.

  Both frames are that plugin's own output — the card is generated by running its
  code over its own fixture, not drawn by hand.


## [0.6.22] - 2026-10-05

### Changed

- Correct the release date in the previous section, which was stamped with the literal string `undefined` by the release stamper. No content or behaviour change; the version is bumped only because npm will not republish an existing version.

## [0.6.37] - 2026-12-05

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.4 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.

## [0.6.36] - 2026-11-24

### Changed

- **`engines.dsh` is now a single `>=0.2.0-0 <0.4.0-0` range.** The append-only union of the 0.1.x/0.2.0/0.2.1/0.2.2/0.2.3 clauses is replaced by one range that admits every 0.2.x-0.3.x host line, so the community plugin index's `0.2.0-0` admission line accepts the published package. Peer dependency ranges and devDependency pins are unchanged; no source or behaviour change.

## [0.6.35] - 2026-11-22

### Changed

- Marketplace display metadata: icon, localized title/description, author.

## [0.6.34] - 2026-11-22

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.1 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.

## [0.6.33] - 2026-11-18

## [0.6.21] - 2026-10-04

undefined

## [0.6.20] - 2026-10-04


### Changed

- Host pins move to `0.2.1-alpha.1`; re-verified against that host line. Every `@deepseek-ai/dsh-*` dev/test dependency now pins `0.2.1-alpha.1`, the `dshWorkshop.compatibility.dshVersions` timeline appends `0.2.1-alpha.1`, and the compatibility baseline in every README records the `dsh-v0.2.1-alpha.1` host. The declared host ranges (`engines.dsh` and the `peerDependencies` union) gain the `|| >=0.2.0-0 <0.3.0 || >=0.2.1-0 <0.3.0` clauses: the previous upper bound was `<0.2.0`, which under semver rejects every 0.2.x host, so the probe host itself was not installable. Nothing was narrowed — the `0.1.x` clauses are unchanged, in place and in order.

## [0.6.19] - 2026-09-25

### Changed

- Host pins move to `0.1.7-rc.2`; re-verified against that host line. Every `@deepseek-ai/dsh-*` dev/test dependency now pins `0.1.7-rc.2`, the `dshWorkshop.compatibility.dshVersions` timeline appends `0.1.7-rc.2`, and the compatibility baseline in every README records the `dsh-v0.1.7-rc.2` host. The declared host ranges (`engines.dsh` and the `peerDependencies` union) are deliberately **unchanged** — they already admit `0.1.7-rc.2`, and a range is what the manifest accepts, not what has been tested.

## [0.6.18] - 2026-09-24
### Changed

- Move the `@deepseek-ai/dsh-*` pins from `0.1.7-alpha.2` to `0.1.7-rc.1` and re-verify against that host line. `dshWorkshop.compatibility.dshVersions` records `0.1.7-rc.1` alongside the earlier lines, the five READMEs name `dsh-v0.1.7-rc.1`, and the compat workflow installs the `0.1.7-rc.1` host (`@deepseek-ai/dsh`, `dsh-base`, `dsh-headless`). The declared peer ranges and `engines.dsh` are deliberately **unchanged**: the existing four-clause union already admits `0.1.7-rc.1`, and the family convention keeps the declared range wider than the verified line. `0.1.7-rc.1` carries no plugin-facing seam change over `0.1.7-alpha.2` — the host's core packages differ only in their version fields — so no source or test expectation had to change. The `@deepseek-ai/dsh-subprocess` **runtime** dependency moves with the dev pins, so the tree holds a single host line.

## [0.6.17] - 2026-09-23

### Fixed

- The `Config` face compiles against the checkout ruler again. `pnpm run typecheck` failed with TS2375 at the `export const Config: z<Config>` annotation; reported at the top level as an `exactOptionalPropertyTypes` mismatch, the chain ended in `Type 'SchemaOutput<boolean, SetRequired<Mode, true>>' is not assignable to type 'boolean'` / `Type 'Volatile<boolean>' is not assignable to type 'boolean'` — even though this schema never calls `.volatile()`. Root cause: the installed schema generation and the compile ruler disagreed. `@deepseek-ai/schemastery` was held on a line with no `Mode` type parameter and no `volatile()` at all, while the checkout ruler (tsconfig `paths`) pulled the newer `vendor/schemastery` into the same program through the aliased `@deepseek-ai/cordis` and `@deepseek-ai/dsh-client-*` faces. Two conflicting declarations of the same global `Schemastery` namespace merged, and the newer `default(value)` signature leaked `Volatile<T>` out of the still-unresolved `Mode` of the older interface. The `Volatile` face was therefore an artifact of two Schemastery copies in one program, not a property of this schema — which is why the same source compiled cleanly under `typecheck:ci` (single Schemastery copy) all along. Putting the whole dependency line on the `0.1.7-alpha.2` ruler leaves a single Schemastery generation in play. **No source change was required**: every field of this Config schema is genuinely NOT volatile, and the plain `Config` interface is already exactly what the schema produces. No cast was introduced, no assertion was weakened, and no field gained or lost a `.volatile()` mark, so the Host's generated settings form and the config-file format are unchanged.

### Changed

- Move every `@deepseek-ai/dsh-*` dependency and devDependency — including the `@deepseek-ai/dsh-subprocess` runtime dependency — to `0.1.7-alpha.2`, and the `@deepseek-ai/schemastery` / `@deepseek-ai/cordis` dev carets to the versions that line declares, so one Schemastery generation is in the program.
- Every declared host range — `engines.dsh` and the eight `peerDependencies` bands — gains the `|| >=0.1.7-0 <0.2.0` arm, so the bands now admit the `0.1.7` prerelease line. Under semver's prerelease rule a range whose only prerelease comparators sit on earlier version tuples cannot admit a later alpha, so the previous three-clause form excluded the very host this release targets. The `peerDependencies` carets for cordis and schemastery already admitted the installed versions and are unchanged. No existing arm was removed or narrowed.
- `dshWorkshop.compatibility.dshVersions` gains `0.1.7-alpha.2`, and all five READMEs name the verified line.
- The compat workflow now installs the `0.1.7-alpha.2` host instead of `0.1.6-alpha.2`, so the scheduled end-to-end run exercises the line this package declares.

## [0.6.16] - 2026-09-18

### Fixed

- **The approval gate no longer reads the session event log.** `writePatch` decided whether to route a profile write through `ctx.approval` by scanning the session's events for `turn/start`/`turn/end` through the synchronous event-snapshot read, which the 0.1.6 line marks `@deprecated` ("new calls are prohibited"). It now reads the published `agent.status === 'running'`; the approval seam must still be present, so a host without it falls back to the explicit UI confirmation path instead of silently treating the write as pre-approved. Regression tests cover running (asks), idle (never asks), and unbound-agent (never asks).

- **The panel's "current session" works again where `SessionListState.current` was removed.** The client read `getSnapshot().current` through a structural cast, which returned `undefined` on the 0.1.6 line and left the panel without a current session; the id is now derived from the per-session retention facts (`retainedBy.mainView > 0`, the upstream `ui-session` pattern), with the legacy field still winning where a host publishes it.

- **Panel styles survive a remount.** The stylesheet installer returned an empty disposer when the `<style>` element already existed, so unmounting the first of two live mounts pulled the sheet out from under the survivor and orphaned the node. Installations are now counted: any live install keeps the element, and only the last disposer removes it (idempotent).

- **A disposed mount no longer registers into a dead fiber.** Mounting the service opens an await window inside `apply`; the status listener, `/mcp` command and probe tool are now registered only when the fiber survived that await (A02).

### Changed

- Declare `dsh.manifestVersion: 1` and the canonical three-clause `engines.dsh` (G-3).
- **Canary duty (this is the family's only canary repo):** the dev/test pins moved to `0.1.6-alpha.2` and both typecheck rulers are green on that face. No new errors surfaced from the raise, so there is no canary warning to forward to the other 31 repositories this round.

## [0.6.15] - 2026-09-15

### Fixed

- **Issue #27 — `disable` / `enable` / `edit` emitted `- set:` fragments the loader dialect does not implement (silent no-op).** Both renderers (`renderPatchFragment` and the `/mcp <server> disable|enable` suggestion) now emit the loader's real dialect: `- id: <entryId>` + `name:` + `disabled:` (or a full `config:` block for edits). `appendPatchFragment` reads the file back to confirm the appended block survived, and `writePatch` re-verifies every write against the loader's re-applied state before reporting success — a skipped patch (wrong dialect, a row living in a layer a profile patch cannot reach such as `$DSH_HOME/cordis.patch.yml`, or a name mismatch) now fails honestly instead of reading "written". New config: `writeVerifyEnabled` (default true) and `writeVerifyTimeoutMs` (default 3000).

### Added

- **Read-only Resources browser.** The shipped `@deepseek-ai/dsh-mcp-resources` service now bridges MCP resources upstream; the console feature-detects the service + the three registered shared tools and offers list / templates / URI read per server card through the OFFICIAL tool pipeline (results stay panel-only). `callTool` now accepts the three shared resource tools and injects the requested `server` into their arguments (conflicts fail closed). Capability detection no longer probes the never-shipped `mcpCatalog` face; Prompts stays `available: false` until upstream bridges prompt templates.

### Changed

- Compatibility baseline raised to `dsh-v0.1.6-alpha.1`: all `@deepseek-ai/dsh-*` dev/test pins and the runtime `dsh-subprocess` pin moved to `0.1.6-alpha.1`; `dshWorkshop.compatibility.dshVersions` gains `0.1.6-alpha.1`; the five-language READMEs now document the id-override CRUD dialect, the Resources browser, the write-verification hardening, and the corrected capabilities wording (Prompts + resource subscriptions pending).

## [0.6.14] - 2026-09-12

### Changed

- Rename the four translated READMEs to `README-<lang>.md`. npm selects the package-page readme as the first markdown file matching its `{README,README.*}` glob (`@npmcli/package-json`, publish path), and that glob order puts `README.<lang>.md` ahead of `README.md` — so npm was serving the Simplified-Chinese file for this package too (measured on 15/15 sampled packages of the family). The new names sit outside the glob, so the English source is served again. No content changed apart from the language-switcher link each translation holds to its siblings, and the repo readme gate still passes. Takes effect with the next release; an already-published version cannot gain a corrected readme retroactively.
- Pin the `@deepseek-ai/dsh-*` dev/test dependencies to the published `0.1.5-rc.2` line and record `0.1.5-rc.2` in `dshWorkshop.compatibility.dshVersions`; the monthly Compat workflow now runs against `0.1.5-rc.2`. The peer range `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0` is unchanged, so no supported host line is dropped.

## [0.6.13] - 2026-09-10

### Changed

- Bump the runtime `zod` range from `^4.4.3` to `^4.5.4` (dependabot #19), which had been merged without a release.
- Bump the build toolchain to `tsdown@0.23` (dependabot #24) and the test toolchain to `vitest@5` together with its matching `@vitest/coverage-v8@5` (#25). `vitest` and `@vitest/coverage-v8` must move in lockstep: vitest 5 changed the coverage payload contract, so leaving the provider at `4.1.10` crashed `pnpm run test:coverage` with `Expected string coverage payload, received object`.

## [0.6.12] - 2026-09-10

### Changed

- Pin the `@deepseek-ai/dsh-*` dev/test dependencies to the published `0.1.5-rc.1` line and record `0.1.5-rc.1` in `dshWorkshop.compatibility.dshVersions`; the monthly Compat workflow now runs against `0.1.5-rc.1`. The peer range `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0` is unchanged, so no supported host line is dropped.

### Docs

- Refresh the five-language README compatibility baseline to `dsh-v0.1.5-rc.1` (verified 2026-09-10).

## [0.6.11] - 2026-09-09

### Fixed

- Align the runtime `@deepseek-ai/dsh-subprocess` pin to `0.1.5-alpha.1` (it was still `0.1.2-rc.1` while the dev/test line had already moved to `0.1.5-alpha.1`): a pinned rc.1 runtime dependency shadows the host's own `0.1.5-alpha.1` tree when the tarball is installed into a `0.1.5-alpha.1` profile, so the stdio probe could resolve the wrong `@deepseek-ai/dsh-*` generation. The package stays a regular `dependencies` entry — `src/probe.ts` value-imports `scrubbedParentEnv` at runtime, so consumers really install it — and no peer range changes.

## [0.6.10] - 2026-09-09

### Changed

- Align the `@deepseek-ai/dsh-*` peer ranges to `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0` and pin the dev/test dependencies to the published `0.1.5-alpha.1` line: adaptation to DeepSeek Harness `dsh-v0.1.5-alpha.1` (session format V3, `ctx.agent` removal, `Inbox` type-only interface); runtime behavior is unchanged for every supported host line.
- Record `0.1.5-alpha.1` in `dshWorkshop.compatibility.dshVersions`.

### Docs

- Refresh the five-language README compatibility baseline to `dsh-v0.1.5-alpha.1` (verified 2026-09-09).

## [0.6.9] - 2026-09-07

### Docs

- Fix the DSH plugin badge URL: shields.io rejects the four-segment static badge form with "404 badge not found"; the label now uses the documented double-dash form (`dsh--plugin`), rendering identically; no behavior change.

## [0.6.8] - 2026-09-07

### Fixed

- Align the `@deepseek-ai/dsh-*` peer ranges to `>=0.1.2-rc.1 <0.2.0`: the older `>=0.1.0-rc.8 <0.2.0` band resolved to only the `0.1.0-rc.8` prerelease under registry-driven resolution and broke fresh tarball installs; no behavior change.

### Docs

- Refresh the five-language README support-version wording: the verified GitHub tag `dsh-v0.1.3-alpha.1` now leads the compatibility claim, while npm `0.1.2-rc.1` stays the published dependency-pin line (peers `>=0.1.2-rc.1 <0.2.0`); no behavior change.


## [0.6.7] - 2026-09-04

### Changed

- Align the devDependency pins and the runtime `@deepseek-ai/dsh-subprocess` pin to the published dsh `0.1.2-rc.1` line, move the compat CI probes from the stale `0.1.2-alpha.3` pins to `0.1.2-rc.1`, and correct the `mcp/status` upstream-seam wording (proposed, not yet shipped — feature-detected); no behavior change.

## [0.6.6] - 2026-09-03

### Changed

- Runtime `dependencies` entry `@deepseek-ai/dsh-subprocess` moved from `0.1.1-rc.2` to the published `0.1.2-alpha.5` line.
- Dev pins `@deepseek-ai/cordis-plugin-loader ^1.0.3` / `@deepseek-ai/cordis-plugin-include ^1.0.7` aligned with the `cordis 4.0.2` peer ranges.

## [0.6.5] - 2026-09-02

### Docs

- Sync the five-language READMEs to the 0.1.2-alpha.5 facts; no behavior change.

## [0.6.4] - 2026-09-02

### Changed

- Align the devDependency pins to the published dsh 0.1.2-alpha.5 line and re-verify the adaptation claims; no behavior change.

## [0.6.3] - 2026-09-01

### Changed

- Align the devDependency pins to the published dsh `0.1.2-alpha.3` line (11 `@deepseek-ai/dsh-*` packages), align `cordis`/`schemastery` to `^4.0.2`/`^3.18.2`, and raise the compat probe pins to `0.1.2-alpha.3`. No behavior change; the five-language READMEs record the alpha.3 fact.

## [0.6.2] - 2026-08-30

### Fixed

- Client half: `ClientContext` now aliases `@deepseek-ai/cordis` `Context`,
  the `remote` service contract comes from
  `@deepseek-ai/dsh-api-remotes/client`, and the slots registry is read
  through a local structural contract — the browser bundle no longer imports
  the removed `@deepseek-ai/dsh-client-runtime` and mounts again on harness
  lines without the client runtime package.

## [0.6.1] - 2026-08-27

### Fixed

- Declare the web-client inject packages (`@deepseek-ai/dsh-client-connection`,
  `@deepseek-ai/dsh-client-locale`, `@deepseek-ai/dsh-client-runtime`,
  `@deepseek-ai/dsh-client-ui-settings`) as optional peerDependencies so the
  bundle composition is explicit and standalone installs stay clean.

## [0.6.0] - 2026-08-26

### Added

- Recommended MCP server catalog plus configuration JSON import/export.

## [0.5.1] - 2026-08-22

### Changed

- All `@deepseek-ai/dsh-*` dependencies moved from the `0.1.0-rc.8` line to `0.1.1-rc.2`: the 15 devDependencies pin `0.1.1-rc.2` exactly, `@deepseek-ai/dsh-subprocess` (the one runtime dependency) pins `0.1.1-rc.2`, and the four peerDependencies (`dsh-commands` / `dsh-jobs` / `dsh-tools` / `dsh-typert-protocol`) keep their `>=0.1.0-rc.8 <0.2.0` range (no rc.2-exclusive API is used). `@deepseek-ai/cordis` and the non-dsh dependency lines are unchanged; the compatibility tables now claim `0.1.1-rc.2`–`0.2.0`, and the compat workflow pins the harness CLI and base/headless bundles to `0.1.1-rc.2`.
- The `/mcp` and `mcp_probe` surfaces are unchanged: rc.2 keeps the `commands.execute(agent, line, images, signal)` signature and the single-`CommandInvocation` handler shape this package already drives, so no call-site edits were needed.

### Engineering

- `pnpm-lock.yaml` regenerated against the rc.2 graph; `minimumReleaseAgeExclude` collapses the stale per-package rc.6 list to a single `@deepseek-ai/*` wildcard so fresh harness releases install without a release-age delay.

## [0.5.0] - 2026-08-21

### Added

- `mcp_probe`, the panel probe action, `/mcp <server> probe`, and the passive probe now support **stdio** MCP servers: a probe on a stdio row spawns the configured `command`/`args` under the same `scrubbedParentEnv` base the mcp-client bridge uses (credential-shaped and `DSH_*` names never leak into the child implicitly) plus the row's explicit `env`/`cwd`, completes one MCP `initialize` handshake over stdin/stdout, and records the sanitized server name/version or a sanitized failure detail — still panel-only, with the same unowned-job semantics (cancel, per-probe timeout, display cap). `ProbeTarget` is now a `kind`-discriminated union (`http` | `stdio`) resolved by `McpPanelService.probeSpec`; streamable-http rows are probed exactly as before.

## [0.4.2] - 2026-08-21

### Changed

- All `@deepseek-ai/dsh-*` dependencies moved from the `0.1.0-rc.6` line to rc.8: the 15 devDependencies pin `0.1.0-rc.8` exactly, and the four peerDependencies (`dsh-commands` / `dsh-jobs` / `dsh-tools` / `dsh-typert-protocol`) now range `>=0.1.0-rc.8 <0.2.0`. `@deepseek-ai/cordis` and the non-dsh dependency lines are unchanged; the compatibility tables now claim `0.1.0-rc.8`–`0.2.0`.
- The `/mcp` and `mcp_probe` surfaces are unchanged. The rc.8 `commands.execute(agent, line, images, signal)` signature carries a new image-attachment parameter; the internal call sites that drive plain invocations (test harness, loader runner, headless verifier) now pass an empty image list.

### Engineering

- `pnpm-lock.yaml` regenerated against the rc.8 graph so the client type faces (`dsh-typert-protocol`, `dsh-api-remotes`) resolve as one version, keeping the `mcpPanel` Remote namespace merge visible to `typecheck:ci`.

## [0.4.1] - 2026-08-19

### Fixed

- The trial console's callId counter now lives on a per-service-instance trial caller (`createTrialCaller`) instead of a module-level `let`, matching its documented per-instance semantics — a plugin reload no longer carries counter state across mounts. (`runTrialCall` is now exported through the caller factory.)

## [0.4.0] - 2026-08-16

### Added

- **MCP management console** (the official `@deepseek-ai/dsh-mcp-client` stays the only bridge; this plugin is now its full experience layer):
  - **Server CRUD in the Settings tab**: add/edit/remove servers through a visual form (stdio and streamable-http shapes); every edit renders as an APPEND-ONLY `cordis.patch.yml` operation (`insert` / `set` / `set disabled: true` — the patch vocabulary has no remove, so removal disables the row and keeps it re-enableable). One-click copy, or approval-gated write: the host asks `ctx.approval` when an agent with an open turn exists, otherwise the explicit interactive confirmation is the approval channel; every write first copies the file to a timestamped backup and prunes to the newest `backupCount`.
  - **Tool trial console**: pick a server → registered `mcp__*` tools → JSON arguments → call through the OFFICIAL `ctx.tools.execute()` pipeline (pre-execute permission policy, approval asks, guards, and post-execute all stay in force). Results show the canonical JSON value plus the rendered content, capped by `trialMaxResultChars`; panel-only, never model context. `/mcp <server> call <tool> [json]` exposes the same pipeline to the model with approval routed through the command's agent.
  - **Health diagnostics**: `/mcp <server> health` and per-card suggestion lists derived from sanitized error text (ENOENT → dependency missing, ECONNREFUSED, ETIMEDOUT, 401/403/404, DNS, rate limit, reconnect exhaustion, failed fiber). Child exit codes / stderr tails are honestly labeled "pending upstream support" until the official client exposes them (proposed in the harness `docs/upstream-proposal.md`).
  - **Capabilities board**: Resources/Prompts availability is feature-detected against a proposed upstream catalog seam; today the console clearly labels both "pending upstream support" (the official client bridges tools only).
- Config: `trialEnabled` / `trialTimeoutMs` / `trialMaxResultChars` / `writeEnabled` (kill switch) / `backupCount`, all with Schemastery schema, fail-loud bounds, and explicit `resolveConfig` re-validation.
- The panel injects NO prompt sections; the only model-facing text it adds remains the two tool/command descriptions.

### Changed

- The snapshot now carries sanitized per-server config views (env/header VALUES never leave the host — keys only, with keep-semantics re-merge for edits), derived diagnostics, and the trial/write policy; the upstream seam consumption now also carries the proposed `exitCode`/`stderrTail` fields when present.
- `/mcp` usage now documents `call` and `health`; the command output stays model-readable and log-reconstructable.
- Sanitization rules unchanged and extended over the new surfaces: fragment previews never contain `!!js` expressions and never echo secret values.

## [0.3.0] - 2026-08-15

### Added

- Panel at a glance: a summary line above the cards (total servers, connected, with errors — counted from the same badge codes the rows show), a server search box that filters cards by name or target, and expand-all / collapse-all buttons (multi-card expansion replaces the single-open accordion).
- Release pipeline: `scripts/release.mjs` (version bump + changelog stamp + full gate + commit + annotated tag, with revert on failure), `scripts/check-tag-version.mjs` (tag/version tripwire for CI), `scripts/changelog-section.mjs` (prints one version's changelog section), and the tag-triggered `release` workflow — gate again → npm publish with provenance → GitHub Release with the packed tarball attached and notes from the changelog.
- Package metadata: `homepage`, `bugs`, and `author` fields.

### Changed

- The dependency line actually lands: typescript 7.0.2 (the TS7 build the tsconfigs were already prepared for), vitest 4.1.10, jsdom 30.0.1 — the full gate suite stays green. The 0.2.1 changelog had claimed these bumps prematurely; that claim is removed from the 0.2.1 entry.

### Engineering

- 109 tests (up from 105): summary counting, server-filter matching, and their agreement with badge derivation.

## [0.2.1] - 2026-08-14

### Fixed

- CI never passed: `pnpm/action-setup` had no pnpm version to install (no `packageManager` field and no `version` input). Added `packageManager: pnpm@11.7.0`, upgraded the actions (checkout@v7, setup-node@v7, pnpm/action-setup@v6), and pinned the pnpm version explicitly in `compat.yml` (its subdirectory checkout has no workspace-root `package.json` to auto-detect from).
- Probe targeting for rows nested under loader groups: `rawEndpoint` compared the group-composed `entry.id` (`include:…`) against the snapshot namespace derived from `entry.options.id`, so group-nested rows without an explicit `serverName` could never be probed.
- Upstream `mcp/status` payloads are validated before storage — a malformed payload (unknown phase, non-numeric counts) previously flowed into the snapshot verbatim and got the whole `mcpPanel/status` response rejected by the strict Typert codec on the client.
- Reconnect counting is idempotent per observed attempt: re-observing the same payload (HMR remount, event + query seed) no longer double counts; `connected`/`disposed` resets the counter so the next outage counts from attempt 1.
- `/mcp <server> disable|enable` on a leftover (unconfigured) `mcp__` namespace emitted a malformed `- set: { id: , … }` suggestion — it now refuses with a localized explanation, and listings mark those rows `unconfigured` instead of `disabled`.
- Job lifecycle states outside the panel vocabulary render as `unknown` (muted) instead of failing the wire codec or throwing at render.
- Repaired mojibake (corrupted em-dashes/arrows) in `docs/upstream-proposal.md`; its status header now points at the implemented fork branch and the Discussions handoff.

### Changed

- The tab polls on a short cadence while any probe is running, so probe rows and the disabled probe button settle even when `refreshIntervalMs` is `0`.
- The tab's error state now shows the underlying failure message instead of a generic notice.
- Badges no longer double-announce to screen readers (dropped `role="img"`/`aria-label`; the label is visible text).
- The `/mcp` command hint is served from the localized message dictionaries.

### Engineering

- tsdown config migrated off the deprecated `external`/`noExternal` options to `deps.neverBundle`/`deps.alwaysBundle`/`deps.onlyBundle`.
- Removed `baseUrl` from the tsconfigs (dropped in TypeScript 7; `paths` resolves relative to the config file), unblocking the typescript@7 line.
- `files` now ships `docs/`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`, and all five READMEs (the published tarball was missing `docs/upstream-proposal.md`, which the READMEs link to).
- 105 tests (up from 96): observation validation and idempotent reconnect counting, nested-row probe targeting, leftover-namespace command behavior, and unknown job-state presentation.

## [0.2.0] - 2026-08-14

### Added

- Panel probe action (`mcpPanel/probe`): one-click connectivity probe of one streamable-http server from the settings tab; results stay panel-only.
- Passive background probes (`passiveProbeEnabled` / `passiveProbeIntervalMs`) with per-server reachability badges kept separate from connection status.
- Suggested panel polling (`refreshIntervalMs`); the tab refreshes automatically on the suggested interval.
- `/mcp` output language (`outputLanguage: 'en' | 'zh' | 'es' | 'pt' | 'hi'`); renderers parameterized on a message dictionary, patch lines stay machine-identical.
- Probe record cap (`maxProbes`) and upstream event freshness (`observedAt` → "last event Ns ago").
- `/mcp <server> probe` command action: start a panel-only probe from the command surface.
- Panel detail row for config-declared policy facts (`configuredNote`: reconnect budget, fail-fast, tool timeout).
- Probe rows show local start/end wall-clock times; the probe button disables while a probe for that server is running.
- Panel polish: focus-visible rings, attempt x/y budget row, bounded server-info display in probe details.

### Changed

- Tool filter input is now per-card: one query per expanded server, no cross-card leakage.
- Polling pauses while the document is hidden and refreshes on visibility regain.
- URL fragment credentials (`#token=…`) are redacted like query credentials, in URLs and free text.
- Leftover (unconfigured) `mcp__` namespaces badge as "unknown" instead of "disabled".
- The settings tab keeps following the app UI language (en/zh — the harness locale face supports those two codes today); the `/mcp` command language is the separate five-language `outputLanguage` config.

### Engineering

- `.gitattributes` pins LF line endings so Windows checkouts stop producing CRLF diff noise.
- Version-consistency tripwire: the probe's MCP `clientInfo.version` must equal the package version.
- CI restores typecheck: `typecheck:ci` resolves the npm-published `0.1.0-rc.6` type faces (new client-* devDeps, no checkout paths); CI matrix runs Node 22 + 24 on Ubuntu + Windows.
- Monthly harness-compat job (`.github/workflows/compat.yml`): packs the plugin, installs it into a fresh web profile of a pinned deepseek-harness SHA, and boots it end to end.
- `scripts/verify-headless.mjs` now replicates the launcher's `prepareProfile` steps (flat module fallback heal, empty root-config write) and locates the installation anchor by walking up (plus `DSH_INSTALL_ANCHOR` override) — it works for plugin repos checked out at any depth under the harness.
- Upstream `mcp/status` seam: implemented in a deepseek-harness branch (`feat/mcp-client-status-observability-seam`) with tests, docs, and an Agent Note; the panel consumes it unchanged — verified end to end with a real `server-everything` row reporting `status: connected (source: upstream-event)`.

## [0.1.0] - 2026-08-14

Initial release.

### Added

- Read-only MCP management panel for the official `@deepseek-ai/dsh-mcp-client`:
  - `/mcp` command (list, per-server detail, `tools`, controlled `disable`/`enable` patch suggestions), model-readable and session-log reconstructable.
  - Settings → Plugins → **MCP** tab (panel-only snapshot over the `mcpPanel` Typert Remote namespace): transport/target, status badges, tool inventory, sanitized errors, reconnect counts, probe results.
  - `mcp_probe` one-shot Streamable HTTP connectivity probe (background job, panel-only results).
  - Display sanitization (URL query credentials, userinfo passwords, header values, bearer tokens, JWTs, env-var credentials).
  - Consumption of the proposed upstream `mcp/status` seam (typed event + query service, feature-detected; honest `unknown`/`derived` fallback).
