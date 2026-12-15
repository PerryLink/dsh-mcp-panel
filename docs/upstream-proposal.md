# Upstream proposal: minimal connection-status observability for `@deepseek-ai/dsh-mcp-client`

> **副本说明**：本文档随本插件仓库分发（权威副本）。提案的最终落点目标是
> `deepseek-ai/deepseek-harness` 仓库的 `docs/upstream-proposal.md`；若二者不一致，
> 以本插件仓库版本为插件实现所依据的契约，PR 内容以提交到上游仓库的版本为准。

> **2026-12 update (0.7.0)**: DSH 0.3 ships the manager-owned typed lifecycle
> (`@deepseek-ai/dsh-mcp-manager`, `mcp-manager/status` + `ctx.mcpManager.watch`),
> which is now the panel's primary status source and the source of truth for
> authorization, waiting-credentials, reconnect, and cleanup facts. This
> proposal is retained for standalone `@deepseek-ai/dsh-mcp-client` rows and
> process-level diagnostics (exit code, stderr tail, passive probes) that are
> still not exposed by the manager. It is no longer the only status path.

**Status:** proposal (not yet merged upstream). Implementation exists in the fork branch
`PerryLink/deepseek-harness:feat/mcp-client-status-observability-seam` (commit `e1611e9`,
rebase of `deepseek-ai/deepseek-harness:master`) with tests, bilingual docs, and an Agent
Note; a ready-to-open PR is described in the handoff at
[deepseek-harness Discussions #1300](https://github.com/deepseek-ai/deepseek-harness/discussions/1300)
(compare link: `deepseek-ai/deepseek-harness/compare/master...PerryLink:feat/mcp-client-status-observability-seam`).
The upstream repository currently does not accept external pull requests; whoever holds merge
access can open the PR from that branch. Target repository: `deepseek-ai/deepseek-harness`,
package `packages/mcp/mcp-client`.
**Author:** `dsh-mcp-panel` (runtime management panel for the official MCP client).
**Scope:** status events + a status query service only. No transport, OAuth, protocol, or reconnect-policy changes.

## Motivation

The official MCP client keeps every connection fact in supervisor closure state
(`packages/mcp/mcp-client/src/connection.ts`): the live client generation,
`failedAttempts`, `connectedAt`, `firstAttemptError`, and the registered tool
disposers are private locals of `startConnection()`. The only observability is
the logger: "reconnecting (warn, with attempt count and delay)", "recovered
(info)", "final failure and disabled-loss (error)" (README "Behavior"). The
package's own invariant companion states the gap explicitly:

> "the bridge exposes no independent server-to-tool snapshot after an
> asynchronous resync" — `src/invariant.ts`

A read-only runtime management surface (a `/mcp` command, a web settings card)
therefore cannot show connection status, recent errors, or reconnect counts
without either reimplementing the client or guessing from the tool registry — and guessing from `ctx.tools` misreports a failed-but-tools-still-registered
server as healthy. This proposal adds the minimal seam that lets any consumer
observe the supervisor without touching its transport or reconnect logic.

## Proposed surface

### 1. Typed Cordis event `mcp/status` (emit)

One emission per supervisor state transition, payload:

```ts
/** App-level connection-status payload emitted on every mcp-client state transition. */
export interface McpStatusPayload {
  /** Stable local namespace from plugin config. */
  serverName: string
  /** Supervisor phase after the transition. */
  phase: 'connecting' | 'connected' | 'waiting' | 'exhausted' | 'disposed'
  /** Consecutive failed attempts in the current outage (0 while connected). */
  attempt: number
  /** Resolved reconnect budget (`reconnect.maxAttempts`). */
  maxAttempts: number
  /** Scheduled backoff delay while `waiting`. */
  delayMs?: number
  /** Raw error text of the failed attempt or re-sync; consumers sanitize before display. */
  error?: string
  /** Tools registered after the last successful sync (`disposers.size`). */
  toolCount: number
  /** Epoch ms of the last successful connect; absent while down. */
  connectedAt?: number
}
```

Emission sites (all inside `startConnection()`, current line numbers):

| Phase | Where | Notes |
|---|---|---|
| `connecting` | top of `connectGeneration()` (line ~237) | `attempt` = `failedAttempts` at entry; first attempt reports 0 |
| `connected` | after initial sync, `connectedAt` set (line ~303) | `attempt: 0`, `toolCount` = `disposers.size` |
| `connected` (re-sync failure) | notification re-sync catch (line ~267) | phase stays `connected` (last good list keeps serving), `error` set |
| `waiting` | `scheduleReconnect()` after the timer is armed (line ~218) | `attempt` after increment, `delayMs` included |
| `exhausted` | give-up branch (line ~213) | after `maxAttempts` consecutive failures |
| `disposed` | `dispose()` entry (line ~327) | terminal per plugin instance |

The event is process-app-level (no agent/session): connection state belongs to
the app, not to a conversation, so a session event would be the wrong carrier
and would pollute every session log with duplicated app state.

### 2. Query service `mcpStatus`

```ts
/** Current per-server status snapshot; the query face of `mcp/status`. */
export interface McpServerStatus extends McpStatusPayload {}

/**
 * Per-app status registry. `report()` is the single writer: it stores the
 * payload and emits the typed `mcp/status` event, so push consumers and
 * late-joining query consumers observe the same truth.
 */
export class McpStatusService extends Service {
  constructor(ctx: Context)            // super(ctx, 'mcpStatus')
  report(payload: McpStatusPayload): void
  list(): McpServerStatus[]
  get(serverName: string): McpServerStatus | undefined
}
```

One service per app root, created by the first live mcp-client instance and
shared by the rest — the same `WeakMap<Context, …>` singleton pattern the file
already uses for `activeServerNames` (`src/index.ts` lines ~45, 148). Each
instance's supervisor calls `report()` at the six sites above. `dispose()`
reports `disposed` before unregistering tools so `toolCount` is still accurate
in the terminal payload.

### 3. Typing

- Event: `declare module '@deepseek-ai/cordis' { interface Events { 'mcp/status'(payload: McpStatusPayload): void } }` with `@mode emit` JSDoc.
- Service: `declare module '@deepseek-ai/cordis' { interface Context { mcpStatus: McpStatusService } }`.
- Both live in a new `src/status.ts`, re-exported from the package root; a new
  `mcp-client-invariant` companion can assert `report` — tool-registry
  generation if desired (optional, not required for this proposal).

## Deliberate non-goals

- **No transport / OAuth / protocol changes** — the supervisor's reconnect
  loop, transport factory, and tool bridge stay byte-for-byte; this only adds
  notifications around them.
- **No sanitization in the event** — the payload is trusted same-process data;
  `error` carries the real text. Display consumers redact before rendering
  (reference implementation: `dsh-mcp-panel` `src/sanitize.ts`).
- **No Typert remote export from mcp-client itself** — which host services
  reach the browser is an app-composition choice (gateway selection), not a
  client-package concern. Panels compose their own remote service over this
  seam, as `dsh-mcp-panel` does.
- **No per-session projection** — app-level runtime-varying state does not
  belong in session logs.

## PR contents (when implemented)

1. `src/status.ts` — payload type, service, event declaration.
2. `src/connection.ts` — six `report()` call sites (no behavior change).
3. `src/index.ts` — mount the shared `McpStatusService` singleton; export the types.
4. `README.md` — "Observability" section documenting the event and the service.
5. Tests — `status.spec.ts` (report/list/get, singleton across two instances),
   `reconnect.spec.ts` additions asserting the emitted phase sequence for a
   crash loop (connecting → connected → waiting → … → exhausted) and for
   `reconnect.enabled: false`.
6. Agent Note per repository convention (non-trivial change).

## Consumer behavior (dsh-mcp-panel, implemented against this proposal)

The panel subscribes `ctx.on('mcp/status', …)` and optionally queries
`ctx.get('mcpStatus')` on start (feature detection — the service is absent
until this PR lands). When neither produces data, the panel reports status as
`unknown` with `statusSource: 'derived'` (from loader entries + tool registry
only) instead of fabricating a connection state. That keeps the panel honest
both before and after this proposal lands.

## Status check 2026-09-09 (0.1.5-alpha.1)

> Measured read-only against `origin/master` = `5dda764e` (`0.1.5-alpha.1`).

- **The seam is still missing.** `git grep -n 'McpStatus' origin/master --
  packages/mcp` -> 0 hits (exit 1); `git grep -n 'mcp/status' origin/master
  -- packages/mcp` -> 0 hits (exit 1). Neither the event, the service, nor
  the vocabulary has landed upstream.
- **Official package paths are unchanged.** The `packages/mcp` group still
  contains exactly one package, `mcp-client`; every path this proposal
  cites (`packages/mcp/mcp-client/src/connection.ts`, `src/index.ts`,
  `src/tools.ts`, `src/transport.ts`) exists on master. The line numbers in
  the emission-site table remain a proposal-time snapshot; re-check them
  when the fork branch is rebased.
- **Discussion #1300 remains the anchor** for the handoff and the
  ready-to-open PR from
  `PerryLink/deepseek-harness:feat/mcp-client-status-observability-seam`.
- Everything else in this document stands as written.

## Status check 2026-09-16 (0.1.6-alpha.1)

> Measured read-only against `origin/master` = `0d1f5000` (`0.1.6-alpha.1`, a 666-commit interval since the previous baseline).

- **The `mcp/status` seam is still missing.** `mcp/status` / `mcpStatus` / `McpStatus` -> 0 hits across `packages`; the mcp-client still exposes no per-server status/observability surface, so the panel keeps its feature-detected, derived-status fallback. The proposal and its tripwire remain unchanged.
- **Resources shipped differently than proposed.** The upstream bridge now provides Resources through a NEW package, `@deepseek-ai/dsh-mcp-resources` (mounted by `packages/bundle/base/cordis.patch.yml:471-472`): the client registers each connection's provider into `ctx.mcpResources`, and the package owns three shared tools (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`). The console's old "catalog seam" idea (`mcpCatalog`) is therefore retired — the panel feature-detects `ctx.mcpResources` + the registered tools and browses resources through the OFFICIAL tools (`src/upstream.ts`, `src/service.ts`, `src/trial.ts`).
- **Prompts and resource subscriptions remain deferred** (`packages/mcp/mcp-client/README.md:209` documents prompts as unsupported); the capabilities board keeps Prompts `available: false`.
- The `dsh-mcp-panel` package now runs its full gate chain against `0.1.6-alpha.1` (compatibility baseline raised from `0.1.5-rc.2`).
