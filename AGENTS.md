# AGENTS.md

Standalone DeepSeek Harness plugin repository (`dsh-mcp-panel`). Development follows the official plugin contract; this file records repo-local decisions. The current host line is DSH `0.3.0-rc.3` (verified 2026-12-17); 0.2.x compatibility paths remain supported.

## Layout

- `src/index.ts` — function-plugin contract (`name`/`inject`/`Config`/`apply`; NO default export — the Loader unwraps `exports.default ?? exports`). Subscribes to the manager's `mcp-manager/status` event and registers the `/mcp` command, tools, and the `mcpPanel` Remote service.
- `src/service.ts` — `McpPanelService` (`TypertRemoteService`, namespace `mcpPanel`):
  - manager-first snapshots and live status observations, legacy event/query fallback;
  - manager `config.servers` preview/write through the official Settings service (`previewManager`/`writeManager`), plus OAuth start/cancel/sign-out, restart, and credential storage;
  - legacy `@deepseek-ai/dsh-mcp-client` patch preview/write (`previewPatch`/`writePatch`), token-bound, consent-gated, backup-first, and loader-reverified with rollback;
  - probes (`probe`, sharing one manager-first path with the `mcp_probe` tool), trials (`callTool`), export/import, and the passive probe loop.
  - All mutation and probe/OAuth/credential surfaces require an owner principal; read-only snapshot access stays available to viewers.
- `src/wire.ts` — snapshot plus action vocabulary and zod v4 codecs; descriptors are shared by the host manifest (`src/typert.host.ts`) and the client Remote contribution (`src/client/remote.ts`) from `MCP_PANEL_INVOCATIONS`.
- `src/manager-source.ts` — structural manager/status/OAuth/restart faces and status mapping; tolerant of manager-shape drift.
- `src/manager-config.ts` — manager operation parsing, raw-entry merging, redaction, and Settings-path-independent helpers.
- `src/upstream.ts` — the proposed legacy `mcp/status` seam (event + query service), feature-detected; retained for standalone profiles without a manager. The docs proposal lives in the harness checkout.
- `src/sanitize.ts` — display redaction (URL query credentials, userinfo passwords, header values, bearer tokens, JWTs). Pure; extreme-case tests in `tests/sanitize.spec.ts`.
- `src/grouping.ts` / `src/aggregate.ts` — pure enumeration/grouping with tool input schemas and approximated context cost, and status aggregation with manager/legacy facts.
- `src/diagnostics.ts` — derived health diagnostics, including manager authorization/credentials/reconnect/cleanup codes.
- `src/command.ts` — the `/mcp` command (standard `CommandResult`; logged via `command/run` + `command/done`), including `restart`.
- `src/patch.ts` — legacy client-row schema validation, keep-semantics merge, preview redaction, and loader-dialect fragment rendering.
- `src/config-io.ts` — versioned export JSON for manager entries and legacy rows, and import parsing/preview helpers.
- `src/token.ts` — in-memory one-time token store: SHA-256 binding, TTL, single use, audit-safe ids. It is an integrity ticket, not human proof.
- `src/trial.ts` — official-pipeline trial caller for `mcp__*` tools and the shared resource tools.
- `src/probe.ts` — `mcp_probe` background job and probe transports; manager-owned paths resolve through the manager.
- `src/client/` — browser half: `$mount` the Remote contribution, register the Plugins tab, `McpPanelTab`, `ManagerServerEditor`, `ServerEditor`, presenter/styles, eight language dictionaries (`zh`, `en`, `ja`, `es`, `fr`, `de`, `ru`, `pt`), and the pure schema-example helper.
- `tests/` — vitest with real `Context` and host services, fake Loader/manager/Settings/credentials faces, and client render/registration tests.

## Hard rules

- The official manager/client own transport, MCP protocol, OAuth flows, and tool registration. Never reimplement a bridge; manager OAuth/restart operations go through the official manager API, and manager configuration goes through official Settings.
- Manager `config.servers` entries are editable; manager server rows and plugin registrations remain read-only and owned by their respective layers.
- Writes are **off by default** (`writeEnabled: false`). Manager writes use Settings revision checks and one-shot preview tokens; legacy writes additionally use the consent gate, backups, loader re-verification, and rollback. Do not bypass the write gate or the owner-only checks.
- Panel content is never model context; `/mcp` output is model-readable and log-reconstructable.
- Everything displayed is sanitized. Configured `headers`, env/header values, and credential values never enter snapshots; previews show preserved values as `***`.
- Writes and state mutations are owner-only. Status/snapshot reads are not gated.
- No prompt sections are registered; the model-facing surface stays limited to the tools/commands.
- `dsh-mcp-panel` does not patch the harness checkout or modify the user's profile outside the official Settings/patch paths.

## Config

Schema in `src/config.ts` (Schemastery, fail-loud bounds, explicit `resolveConfig`): `probeEnabled`, `probeTimeoutMs`, `maxProbes`, `refreshIntervalMs`, `outputLanguage` (`en | zh | es | pt | hi` for `/mcp`), `passiveProbeEnabled`, `passiveProbeIntervalMs`, `trialEnabled`, `trialTimeoutMs`, `trialMaxResultChars`, `writeEnabled`, `allowUnattendedWrites`, `writeVerifyEnabled`, `writeVerifyTimeoutMs`, `backupCount`, and `catalogEntries`. `cordis.patch.yml` documents the same keys. `package.json#dshWorkshop` is the Workshop intake manifest.

## Commands

`typescript` + `tsdown` are regular `dependencies` on purpose: pnpm does not install devDependencies of git-hosted packages, and the git channel's `prepare` must build with production dependencies alone. `scripts/prepare.mjs` is the single build entry (`tsc` declarations → `lib/types`, tsdown bundles → `lib/index.js` + `lib/typert.host.js` + `lib/client.js`).

## Gate

Run `pnpm run typecheck && pnpm test && pnpm run lint && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts`. CI also runs `typecheck:ci` (registry type faces), `check:readmes`, `check:version`, and coverage. `typecheck` uses the local harness checkout via tsconfig `paths`; `typecheck:ci` resolves the npm-published type faces. Keep both green.

`compat.yml` exercises 0.2.2-rc.5, 0.2.3-alpha.4, and 0.3.0-rc.3. `scripts/verify-headless.mjs` boots the real web profile with this plugin installed; it requires a pre-seeded `DSH_VERIFY_HOME` and `DSH_INSTALL_ANCHOR=/path/to/deepseek-harness/apps/cli/package.json`. Set `DSH_VERIFY_MANAGER_SMOKE=1` for the preview-only manager Settings check.

## Release

`node scripts/release.mjs <x.y.z>` bumps `package.json` (and the hardcoded probe `clientInfo.version` in `src/probe.ts`), stamps the `## [Unreleased]` CHANGELOG section, re-runs the gate, commits, and tags locally — never pushes. The `release` workflow publishes npm with provenance and creates the GitHub Release. Tags are `v<x.y.z>`.

## Docs

- Five-language READMEs (`README.md`, `README-en.md`, `README-es.md`, `README-pt.md`, `README-hi.md`). README.md (Chinese) is the structure source of truth; README-en.md is its English counterpart. Keep all five in sync, including section count, install command, and every configuration-table key.
- GitHub topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `deepseek`, `cordis`, `mcp`, `mcp-client`, `observability`, `panel`; npm keywords mirror them.

## Peer versions

The package supports the 0.2.x and 0.3.x host lines where its feature-detected seams exist. Optional peers for the 0.3 manager path are `@deepseek-ai/dsh-mcp-manager`, `@deepseek-ai/dsh-settings`, and `@deepseek-ai/dsh-credentials`; `@deepseek-ai/dsh-config-editor` is not a direct dependency (the Settings service owns that path). `@types/node` tracks the supported Node floor; do not accept major bumps that the supported runtime does not have.
