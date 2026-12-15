/**
 * The console's wire vocabulary: the snapshot types served over the
 * `mcpPanel` Remote namespace, their zod v4 validation schema (the strict
 * codec both Typert faces carry), and the invocation descriptors shared
 * verbatim by the host `./typert` manifest (`src/typert.host.ts`) and the
 * client Remote contribution (`src/client/remote.ts`). One canonical source
 * for both faces keeps the host and client codecs from ever drifting apart.
 *
 * Values that could be large or heterogeneous (trial results) cross the wire
 * as single bounded JSON strings; every scalar here has an explicit shape.
 *
 * @module dsh-mcp-panel/wire
 */

import { z } from 'zod'
import type { InvocationDescriptor } from '@deepseek-ai/dsh-typert-protocol'

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** The panel's host-management surface is owner-only. */
    'mcpPanel/owner-only': {}
  }
}

/** Transport recorded for one configured mcp-client row. */
export type McpTransport = 'stdio' | 'streamable-http' | 'unknown'

/** Cordis Fiber phases projected for display; `null` = no fiber observed. */
export type McpFiberPhase = 'pending' | 'loading' | 'active' | 'failed' | 'unloading' | null

/** Connection phase from the official manager, the optional legacy `mcp/status` seam, or derived facts. */
export type McpConnectionPhase =
  | 'connecting'
  | 'connected'
  | 'waiting'
  | 'waiting-credentials'
  | 'waiting-authorization'
  | 'failed'
  | 'disabled'
  | 'exhausted'
  | 'disposed'
  | 'unknown'

/** Terminal failure reasons exposed by the official manager/client connection status. */
export type McpConnectionFailure = 'gave-up' | 'reconnect-disabled' | 'unclosed-generation' | 'load' | 'cleanup'

/** Why a configured OAuth server is waiting for explicit authorization. */
export type McpConnectionWaitReason = 'missing' | 'expired' | 'binding' | 'rejected' | 'scope'

/** One live OAuth authorization attempt projected from the manager list. */
export interface McpAuthorizationView {
  /** Attempt identity; cancelling supports only this attempt. */
  readonly id: string
  /** Current phase of the explicit authorization attempt. */
  readonly phase: 'starting' | 'waiting-browser' | 'exchanging' | 'committing' | 'authorized' | 'cancelled' | 'failed'
  /** Browser page for the Host-side authorization flow, when waiting for a browser. */
  readonly authorizationUrl: string | null
  /** Sanitized failure description, when failed. */
  readonly lastError: string | null
}

/** One observed connection transition retained for the per-server history. */
export interface McpStatusHistoryEntry {
  /** Epoch ms of the observation. */
  readonly at: number
  /** Connection phase reported at that transition. */
  readonly phase: McpConnectionPhase
  /** Waiting reason or terminal failure code, when one was reported. */
  readonly detail: string | null
}

/** Provenance of the connection fields: the MCP manager, upstream events, or derived facts. */
export type McpStatusSource = 'manager' | 'upstream-event' | 'derived'

/**
 * Which data source produced one server row: the official MCP manager
 * (`ctx.mcpManager` or its declaring Loader rows), a standalone
 * `@deepseek-ai/dsh-mcp-client` row, or a leftover tool namespace.
 */
export type McpServerSource = 'manager' | 'loader' | 'registry'

/** How a manager-owned row was declared; null outside manager sources. */
export type McpManagerEntrySourceView = 'config' | 'server-row' | 'registered'

/** Data-source facts behind the honest empty state. */
export interface McpPanelSources {
  /** Which channel supplied manager-owned servers (`absent` = no manager composed). */
  manager: 'service' | 'loader' | 'absent'
  /** Whether manager-owned servers could be enumerated at all. */
  managerReadable: boolean
  /** Manager-owned server rows read from the manager. */
  managerServerCount: number
  /** Standalone `@deepseek-ai/dsh-mcp-client` rows read from the Loader. */
  loaderServerCount: number
}

/** The empty-state decision, derived from {@link McpPanelSources}. */
export type McpEmptyState = 'none' | 'empty' | 'manager-unreadable'

/** One MCP tool's model-facing view (public name + one-line description). */
export interface McpToolView {
  /** Public tool name (`mcp__<server>__<raw>` or its deterministic normalized form). */
  name: string
  /** Server-provided description; empty when absent. */
  description: string
  /** The tool's input JSON Schema, when the registry exposes it. */
  inputSchema: Record<string, unknown> | null
  /** The tool's output JSON Schema, when the official definition exposes it. */
  outputSchema?: Record<string, unknown> | null
  /** Approximate characters this tool definition contributes to a prompt (name + description + schema). */
  schemaChars: number
}

/**
 * Sanitized editing view of one row's config. Secret VALUES never appear:
 * env/header entries are exposed as KEYS only (the editor's "unchanged"
 * placeholder keeps the raw value host-side). The URL is credential-redacted
 * for display; editing semantics re-merge raw values host-side, so a redacted
 * value never round-trips.
 */
export interface McpServerConfigView {
  /** Effective namespace. */
  serverName: string
  /** Declared transport; `unknown` when the row is malformed. */
  transport: McpTransport
  /** stdio: the executable. */
  command: string | null
  /** stdio: the argument list (display form). */
  args: readonly string[]
  /** stdio: working directory. */
  cwd: string | null
  /** http: sanitized endpoint URL. */
  url: string | null
  /** env keys present on the raw row (values never leave the host). */
  envKeys: readonly string[]
  /** header keys present on the raw row (values never leave the host). */
  headerKeys: readonly string[]
  /** Per-tool-call timeout ms, or null when unset. */
  toolCallTimeoutMs: number | null
  /** failOnStartupError, or null when unset. */
  failOnStartupError: boolean | null
  /** Per-attempt startup budget in ms, or null when unset. */
  startupTimeoutMs: number | null
  /** Transport/local-cleanup budget in ms, or null when unset. */
  closeTimeoutMs: number | null
  /** reconnect.enabled, or null when unset. */
  reconnectEnabled: boolean | null
  /** reconnect.maxAttempts, or null when unset. */
  reconnectMaxAttempts: number | null
  /** reconnect.initialDelayMs, or null when unset. */
  reconnectInitialDelayMs: number | null
  /** reconnect.maxDelayMs, or null when unset. */
  reconnectMaxDelayMs: number | null
  /** toolLoading policy (`on-demand` keeps tools out of lists until loaded); null when unset. */
  toolLoading: 'eager' | 'on-demand' | null
  /** OAuth configuration (never contains tokens), or null when not configured. */
  oauth: {
    credentialKey: string
    clientId: string | null
    scope: string | null
    requestTimeoutMs: number | null
    authorizationTimeoutMs: number | null
  } | null
}

/** One derived health suggestion (code = locale key, text = English fallback). */
export interface McpDiagnosticView {
  /** Localization code (`diag_<code>`). */
  code: string
  /** English fallback text, always renderable. */
  text: string
}

/** One MCP server's status view. */
export interface McpServerView {
  /** Stable namespace from plugin config. */
  serverName: string
  /** Which data source produced this row. */
  source: McpServerSource
  /** Manager declaration source when this row is manager-owned; null otherwise. */
  managerEntrySource: McpManagerEntrySourceView | null
  /** Loader entry id carrying the mcp-client row (`''` for manager-owned and leftover rows). */
  entryId: string
  /** Declared transport; `unknown` when the row is not an mcp-client row or is malformed. */
  transport: McpTransport
  /** Display target: the command line (stdio) or the sanitized URL (streamable-http). */
  target: string
  /** Effective loader disabled state (includes parent groups and `!!js` evaluation). */
  enabled: boolean
  /** Whether a configured or registered declaration still exists (false = retained cleanup record). */
  configured: boolean
  /** Cordis fiber phase of the row; `null` when no fiber exists. */
  fiberPhase: McpFiberPhase
  /** Config-declared policy facts (reconnect budget, fail-fast, tool timeout); `null` = defaults. */
  configuredNote: string | null
  /** Registered tools under `mcp__<server>__` (`ctx.tools.getAll()`, or the 0.2.2 `schemas()` fallback). */
  toolCount: number
  /** The model-visible tools; empty for a server with none registered. */
  tools: readonly McpToolView[]
  /** Connection phase; `unknown` when no upstream status was observed. */
  phase: McpConnectionPhase
  /** Terminal failure reason exposed by the official manager, or null. */
  failure: McpConnectionFailure | null
  /** Why an OAuth entry waits for explicit authorization, or null. */
  waitingReason: McpConnectionWaitReason | null
  /** Current OAuth authorization attempt for a manager-owned entry, or null. */
  authorization: McpAuthorizationView | null
  /** Most recent observed transitions, oldest first (bounded by the Host). */
  history: readonly McpStatusHistoryEntry[]
  /** Raw tool names advertised by the latest manager probe, when available. */
  advertisedTools?: readonly string[]
  /** Failed attempts in the current outage (upstream); `-1` when unknown. */
  attempt: number
  /** Resolved reconnect budget (upstream); `-1` when unknown. */
  maxAttempts: number
  /** Scheduled backoff delay while `waiting`; `null` otherwise or unknown. */
  delayMs: number | null
  /** Reconnect attempts observed this process; `-1` when unknown. */
  reconnectCount: number
  /** Most recent error, sanitized for display; `null` when none or unknown. */
  lastError: string | null
  /** Epoch ms of the last successful connect (upstream); `null` otherwise or unknown. */
  connectedAt: number | null
  /** Epoch ms when this process last received an upstream status event; `null` without one. */
  observedAt: number | null
  /** Passive-probe reachability (`null` = probing disabled or never run). */
  probeState: 'reachable' | 'unreachable' | null
  /** Epoch ms of the latest passive-probe settlement; `null` without one. */
  probeCheckedAt: number | null
  /** Where the connection fields came from. */
  statusSource: McpStatusSource
  /** Sanitized editing view of the row's config (`null` for leftover namespaces). */
  config: McpServerConfigView | null
  /** Derived health suggestions (empty = nothing to suggest). */
  diagnostics: readonly McpDiagnosticView[]
  /** PROPOSED upstream: child exit code at failure; `null` = pending upstream support. */
  exitCode: number | null
  /** PROPOSED upstream: sanitized stderr tail; `null` = pending upstream support. */
  stderrTail: string | null
}

/** One background connectivity probe (panel-only; never model context). */
export interface McpProbeView {
  /** Background-job id (`mcp-probe-N`). */
  id: string
  /** Server the probe targeted. */
  serverName: string
  /** Job lifecycle state (`unknown` for registry states outside this panel's vocabulary). */
  status: 'running' | 'stopping' | 'completed' | 'killed' | 'failed' | 'unknown'
  /** Epoch ms when the probe started. */
  startedAt: number
  /** Epoch ms when the probe settled; `null` while running. */
  finishedAt: number | null
  /** Sanitized one-line detail (HTTP status, latency, server info, or error). */
  detail: string | null
}

/** One bridged capability's availability (`false` = pending upstream support). */
export interface McpCapabilityView {
  /** Whether the upstream bridge exposes this capability today. */
  available: boolean
}

/** One recommended MCP server catalog entry (non-secret display view). */
export interface McpCatalogEntryView {
  /** Stable slug, also the `serverName`. */
  id: string
  /** Display name. */
  name: string
  /** One-line description. */
  description: string
  /** Declared transport. */
  transport: 'stdio' | 'streamable-http'
  /** stdio: executable. */
  command?: string
  /** stdio: argument list. */
  args?: readonly string[]
  /** streamable-http: endpoint URL. */
  url?: string
  /** Recommended env variable names (values are user-supplied, never shipped). */
  envKeys?: readonly string[]
  /** Recommended header names (values are user-supplied, never shipped). */
  headerKeys?: readonly string[]
  /** Discovery tags. */
  tags?: readonly string[]
}

/** The complete panel snapshot served by `mcpPanel/status`. */
export interface McpPanelSnapshot {
  /** True when the upstream `mcp/status` seam produced data this process. */
  observed: boolean
  /** Absolute path of the profile patch layer that the CRUD console writes. */
  patchFile: string | null
  /** Suggested panel refresh interval in ms; `0` = the tab refreshes on demand only. */
  refreshIntervalMs: number
  /** Data-source facts for the honest empty state. */
  sources: McpPanelSources
  /** One row per server namespace (configured rows first, leftover namespaces last). */
  servers: readonly McpServerView[]
  /** Connectivity probes this process, newest first. */
  probes: readonly McpProbeView[]
  /** Resources availability (bridged by the shipped `dsh-mcp-resources` service) and Prompts (still deferred upstream). */
  capabilities: {
    resources: McpCapabilityView
    prompts: McpCapabilityView
  }
  /** Trial console policy: enabled flag and panel-side limits. */
  trial: {
    enabled: boolean
    timeoutMs: number
    maxResultChars: number
  }
  /** Whether profile-patch writes are allowed at all (kill switch; default false). */
  writeEnabled: boolean
  /** Recommended MCP server directory (built-in + user overlay). */
  catalog: readonly McpCatalogEntryView[]
}

/** Strict wire schema for one manager OAuth authorization attempt. */
export const MCP_AUTHORIZATION_VIEW_SCHEMA = z.object({
  id: z.string(),
  phase: z.union([z.literal('starting'), z.literal('waiting-browser'), z.literal('exchanging'), z.literal('committing'), z.literal('authorized'), z.literal('cancelled'), z.literal('failed')]),
  authorizationUrl: z.string().nullable(),
  lastError: z.string().nullable(),
})

/** Strict wire schema for {@link McpPanelSnapshot} (zod v4, both Typert faces). */
export const MCP_PANEL_SNAPSHOT_SCHEMA = z.object({
  observed: z.boolean(),
  patchFile: z.string().nullable(),
  refreshIntervalMs: z.number().int(),
  sources: z.object({
    manager: z.union([z.literal('service'), z.literal('loader'), z.literal('absent')]),
    managerReadable: z.boolean(),
    managerServerCount: z.number().int(),
    loaderServerCount: z.number().int(),
  }),
  servers: z.array(z.object({
    serverName: z.string(),
    source: z.union([z.literal('manager'), z.literal('loader'), z.literal('registry')]),
    managerEntrySource: z.union([z.literal('config'), z.literal('server-row'), z.literal('registered'), z.null()]),
    entryId: z.string(),
    transport: z.union([z.literal('stdio'), z.literal('streamable-http'), z.literal('unknown')]),
    target: z.string(),
    enabled: z.boolean(),
    configured: z.boolean(),
    fiberPhase: z.union([z.literal('pending'), z.literal('loading'), z.literal('active'), z.literal('failed'), z.literal('unloading'), z.null()]),
    configuredNote: z.string().nullable(),
    toolCount: z.number().int(),
    tools: z.array(z.object({
      name: z.string(),
      description: z.string(),
      inputSchema: z.record(z.string(), z.unknown()).nullable(),
      outputSchema: z.record(z.string(), z.unknown()).nullable().optional(),
      schemaChars: z.number().int(),
    })),
    phase: z.union([
      z.literal('connecting'), z.literal('connected'), z.literal('waiting'),
      z.literal('waiting-credentials'), z.literal('waiting-authorization'), z.literal('failed'),
      z.literal('disabled'), z.literal('exhausted'), z.literal('disposed'), z.literal('unknown'),
    ]),
    failure: z.union([z.literal('gave-up'), z.literal('reconnect-disabled'), z.literal('unclosed-generation'), z.literal('load'), z.literal('cleanup'), z.null()]),
    waitingReason: z.union([z.literal('missing'), z.literal('expired'), z.literal('binding'), z.literal('rejected'), z.literal('scope'), z.null()]),
    authorization: MCP_AUTHORIZATION_VIEW_SCHEMA.nullable(),
    history: z.array(z.object({
      at: z.number().int(),
      phase: z.union([
        z.literal('connecting'), z.literal('connected'), z.literal('waiting'),
        z.literal('waiting-credentials'), z.literal('waiting-authorization'), z.literal('failed'),
        z.literal('disabled'), z.literal('exhausted'), z.literal('disposed'), z.literal('unknown'),
      ]),
      detail: z.string().nullable(),
    })),
    advertisedTools: z.array(z.string()).optional(),
    attempt: z.number().int(),
    maxAttempts: z.number().int(),
    delayMs: z.number().int().nullable(),
    reconnectCount: z.number().int(),
    lastError: z.string().nullable(),
    connectedAt: z.number().int().nullable(),
    observedAt: z.number().int().nullable(),
    probeState: z.union([z.literal('reachable'), z.literal('unreachable'), z.null()]),
    probeCheckedAt: z.number().int().nullable(),
    statusSource: z.union([z.literal('manager'), z.literal('upstream-event'), z.literal('derived')]),
    config: z.object({
      serverName: z.string(),
      transport: z.union([z.literal('stdio'), z.literal('streamable-http'), z.literal('unknown')]),
      command: z.string().nullable(),
      args: z.array(z.string()),
      cwd: z.string().nullable(),
      url: z.string().nullable(),
      envKeys: z.array(z.string()),
      headerKeys: z.array(z.string()),
      toolCallTimeoutMs: z.number().int().nullable(),
      failOnStartupError: z.boolean().nullable(),
      startupTimeoutMs: z.number().int().nullable(),
      closeTimeoutMs: z.number().int().nullable(),
      reconnectEnabled: z.boolean().nullable(),
      reconnectMaxAttempts: z.number().int().nullable(),
      reconnectInitialDelayMs: z.number().int().nullable(),
      reconnectMaxDelayMs: z.number().int().nullable(),
      toolLoading: z.union([z.literal('eager'), z.literal('on-demand'), z.null()]),
      oauth: z.object({
        credentialKey: z.string(),
        clientId: z.string().nullable(),
        scope: z.string().nullable(),
        requestTimeoutMs: z.number().int().nullable(),
        authorizationTimeoutMs: z.number().int().nullable(),
      }).nullable(),
    }).nullable(),
    diagnostics: z.array(z.object({
      code: z.string(),
      text: z.string(),
    })),
    exitCode: z.number().int().nullable(),
    stderrTail: z.string().nullable(),
  })),
  probes: z.array(z.object({
    id: z.string(),
    serverName: z.string(),
    status: z.union([z.literal('running'), z.literal('stopping'), z.literal('completed'), z.literal('killed'), z.literal('failed'), z.literal('unknown')]),
    startedAt: z.number().int(),
    finishedAt: z.number().int().nullable(),
    detail: z.string().nullable(),
  })),
  capabilities: z.object({
    resources: z.object({ available: z.boolean() }),
    prompts: z.object({ available: z.boolean() }),
  }),
  trial: z.object({
    enabled: z.boolean(),
    timeoutMs: z.number().int(),
    maxResultChars: z.number().int(),
  }),
  writeEnabled: z.boolean(),
  catalog: z.array(z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    transport: z.union([z.literal('stdio'), z.literal('streamable-http')]),
    command: z.string().optional(),
    args: z.array(z.string()).optional(),
    url: z.string().optional(),
    envKeys: z.array(z.string()).optional(),
    headerKeys: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
  })),
})

/**
 * Dual-shape strict Typert codec, compatible with BOTH published codec
 * generations: every published harness line (through `0.1.6-alpha.1`) reads
 * `codec.schema` (a zod v4 instance), while current master reads
 * `codec.create()` (a schema factory). Carrying both fields keeps the same
 * built bundle working on either loader; each loader ignores the field it
 * does not read.
 *
 * @param typeSymbol - generated type identity for diagnostics.
 * @param schema - the zod v4 schema that validates the boundary value.
 */
function strictCodec(typeSymbol: string, schema: z.ZodType): {
  readonly mode: 'strict'
  readonly typeSymbol: string
  readonly schema: z.ZodType
  readonly create: () => z.ZodType
} {
  return { mode: 'strict', typeSymbol, schema, create: () => schema }
}

/**
 * The `mcpPanel/status` invocation descriptor, shared verbatim by the host
 * `TYPERT` manifest (`src/typert.host.ts`) and the client
 * `TypertRemoteContribution` (`src/client/remote.ts`). Hand-written in the
 * exact shape the Typert generator emits; validated by the typert loader and
 * the client registry at mount time.
 */
export const MCP_PANEL_STATUS_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/status',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'status',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([]),
  result: Object.freeze(strictCodec('dsh-mcp-panel/types#McpPanelSnapshot', MCP_PANEL_SNAPSHOT_SCHEMA)),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** Result of the `mcpPanel/probe` invocation: a started panel-only probe. */
export interface ProbeStarted {
  /** Background-job id (`mcp-probe-N`). */
  jobId: string
  /** Where the result lands: the settings tab, never model context. */
  note: string
}

/** Strict wire schema for {@link ProbeStarted}. */
export const PROBE_STARTED_SCHEMA = z.object({
  jobId: z.string(),
  note: z.string(),
})

/**
 * The `mcpPanel/probe` invocation descriptor: start a one-shot probe from the
 * settings panel (same background-job mechanics as the `mcp_probe` tool).
 */
export const MCP_PANEL_PROBE_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/probe',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'probe',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([Object.freeze({
    name: 'serverName',
    wire: 'serverName',
    source: 'json',
    codec: strictCodec('dsh-mcp-panel/types#ProbeRequestServerName', z.string()),
  } satisfies InvocationDescriptor['parameters'][number])]),
  result: strictCodec('dsh-mcp-panel/types#ProbeStarted', PROBE_STARTED_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** Result of `mcpPanel/restart`: the manager-owned server that was rebuilt. */
export interface RestartResult {
  /** Server key rebuilt with a fresh reconnect budget. */
  serverName: string
}

/** Strict wire schema for {@link RestartResult}. */
export const RESTART_RESULT_SCHEMA = z.object({
  serverName: z.string(),
})

/** The `mcpPanel/restart` invocation descriptor: rebuild one manager-owned server. */
export const MCP_PANEL_RESTART_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/restart',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'restart',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([Object.freeze({
    name: 'serverName',
    wire: 'serverName',
    source: 'json',
    codec: strictCodec('dsh-mcp-panel/types#RestartRequestServerName', z.string()),
  } satisfies InvocationDescriptor['parameters'][number])]),
  result: strictCodec('dsh-mcp-panel/types#RestartResult', RESTART_RESULT_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/**
 * Result of `mcpPanel/previewManager`: a reviewer-facing, secret-redacted
 * projection of one manager `config.servers` operation. The token binds the
 * exact operation and Settings revision; authorization happens on write.
 */
export interface ManagerPreview {
  /** Pretty JSON review of the resulting entry or the row operation. */
  preview: string
  /** Settings namespace (the manager Loader entry id). */
  namespace: string
  /** Settings revision the preview was computed from. */
  revision: number
  /** Single-use write token bound to op + revision + namespace. */
  token: string
  /** Epoch ms after which the token is refused. */
  tokenExpiresAt: number
}

/** Strict wire schema for {@link ManagerPreview}. */
export const MANAGER_PREVIEW_SCHEMA = z.object({
  preview: z.string(),
  namespace: z.string(),
  revision: z.number().int(),
  token: z.string(),
  tokenExpiresAt: z.number().int(),
})

/** Result of `mcpPanel/writeManager`: the Settings-backed manager operation. */
export interface ManagerWriteResult {
  /** Settings namespace that was mutated. */
  namespace: string
  /** Which approval path authorized the write. */
  approvalPath: 'harness-approval' | 'unattended-write'
  /** What the user should know after the atomic Settings write. */
  note: string
}

/** Strict wire schema for {@link ManagerWriteResult}. */
export const MANAGER_WRITE_RESULT_SCHEMA = z.object({
  namespace: z.string(),
  approvalPath: z.union([z.literal('harness-approval'), z.literal('unattended-write')]),
  note: z.string(),
})

/** The `mcpPanel/previewManager` invocation descriptor: review one manager config operation. */
export const MCP_PANEL_MANAGER_PREVIEW_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/previewManager',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'previewManager',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([Object.freeze({
    name: 'opJson',
    wire: 'opJson',
    source: 'json',
    codec: strictCodec('dsh-mcp-panel/types#ManagerOpJson', z.string()),
  } satisfies InvocationDescriptor['parameters'][number])]),
  result: strictCodec('dsh-mcp-panel/types#ManagerPreview', MANAGER_PREVIEW_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** The `mcpPanel/writeManager` invocation descriptor: apply one reviewed manager config operation. */
export const MCP_PANEL_MANAGER_WRITE_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/writeManager',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'writeManager',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([
    Object.freeze({
      name: 'opJson',
      wire: 'opJson',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#ManagerOpJson', z.string()),
    } satisfies InvocationDescriptor['parameters'][number]),
    Object.freeze({
      name: 'token',
      wire: 'token',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#ManagerToken', z.string()),
    } satisfies InvocationDescriptor['parameters'][number]),
    Object.freeze({
      name: 'revision',
      wire: 'revision',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#ManagerRevision', z.number().int()),
    } satisfies InvocationDescriptor['parameters'][number]),
    Object.freeze({
      name: 'sessionId',
      wire: 'sessionId',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#ManagerSessionId', z.string()),
      acceptsUndefined: true,
    } satisfies InvocationDescriptor['parameters'][number]),
  ]),
  result: strictCodec('dsh-mcp-panel/types#ManagerWriteResult', MANAGER_WRITE_RESULT_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** Result of a manager operation that only confirms its target server. */
export interface ServerActionResult {
  /** Server that the manager acted on. */
  serverName: string
}

/** Result of storing one credential reference for manager env/header templates. */
export interface CredentialStoreResult {
  /** The reference that now holds a stored value. */
  ref: string
}

/** Strict wire schema for {@link CredentialStoreResult}. */
export const CREDENTIAL_STORE_RESULT_SCHEMA = z.object({
  ref: z.string(),
})

/** The `mcpPanel/storeCredential` invocation descriptor. */
export const MCP_PANEL_CREDENTIAL_STORE_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/storeCredential',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'storeCredential',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([
    Object.freeze({
      name: 'ref',
      wire: 'ref',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#CredentialRef', z.string()),
    } satisfies InvocationDescriptor['parameters'][number]),
    Object.freeze({
      name: 'value',
      wire: 'value',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#CredentialValue', z.string()),
    } satisfies InvocationDescriptor['parameters'][number]),
  ]),
  result: strictCodec('dsh-mcp-panel/types#CredentialStoreResult', CREDENTIAL_STORE_RESULT_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** Strict wire schema for {@link ServerActionResult}. */
export const SERVER_ACTION_RESULT_SCHEMA = z.object({
  serverName: z.string(),
})

/** The `mcpPanel/startAuthorization` invocation descriptor. */
export const MCP_PANEL_AUTH_START_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/startAuthorization',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'startAuthorization',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([Object.freeze({
    name: 'serverName',
    wire: 'serverName',
    source: 'json',
    codec: strictCodec('dsh-mcp-panel/types#AuthServerName', z.string()),
  } satisfies InvocationDescriptor['parameters'][number])]),
  result: strictCodec('dsh-mcp-panel/types#AuthorizationStartResult', MCP_AUTHORIZATION_VIEW_SCHEMA.nullable()),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** The `mcpPanel/cancelAuthorization` invocation descriptor. */
export const MCP_PANEL_AUTH_CANCEL_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/cancelAuthorization',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'cancelAuthorization',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([
    Object.freeze({
      name: 'serverName',
      wire: 'serverName',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#AuthCancelServerName', z.string()),
    } satisfies InvocationDescriptor['parameters'][number]),
    Object.freeze({
      name: 'attemptId',
      wire: 'attemptId',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#AuthAttemptId', z.string()),
    } satisfies InvocationDescriptor['parameters'][number]),
  ]),
  result: strictCodec('dsh-mcp-panel/types#AuthCancelResult', SERVER_ACTION_RESULT_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** The `mcpPanel/signOut` invocation descriptor. */
export const MCP_PANEL_AUTH_SIGNOUT_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/signOut',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'signOut',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([Object.freeze({
    name: 'serverName',
    wire: 'serverName',
    source: 'json',
    codec: strictCodec('dsh-mcp-panel/types#AuthSignOutServerName', z.string()),
  } satisfies InvocationDescriptor['parameters'][number])]),
  result: strictCodec('dsh-mcp-panel/types#AuthSignOutResult', SERVER_ACTION_RESULT_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/**
 * Result of `mcpPanel/previewPatch`: the generated fragment before any write.
 *
 * The fragment is display-safe (preserved raw secret values render as `***`).
 * `token` is a one-time integrity ticket bound to the canonical RAW fragment,
 * not proof that a human approved the operation: authorization happens in
 * `writePatch` through the host approval seam or the explicit unattended-write
 * opt-in.
 */
export interface PatchPreview {
  /** The generated YAML block (append-only operation). */
  fragment: string
  /** Absolute target file, or null when the profile patch path is unknown. */
  file: string | null
  /** Number of operations in the fragment (always 1). */
  ops: number
  /** Single-use write token for {@link PatchWriteResult}'s invocation. */
  token: string
  /** Epoch ms after which the token is refused. */
  tokenExpiresAt: number
}

/** Strict wire schema for {@link PatchPreview}. */
export const PATCH_PREVIEW_SCHEMA = z.object({
  fragment: z.string(),
  file: z.string().nullable(),
  ops: z.number().int(),
  token: z.string(),
  tokenExpiresAt: z.number().int(),
})

/** The `mcpPanel/previewPatch` invocation descriptor: render one CRUD op. */
export const MCP_PANEL_PREVIEW_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/previewPatch',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'previewPatch',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([Object.freeze({
    name: 'opJson',
    wire: 'opJson',
    source: 'json',
    codec: strictCodec('dsh-mcp-panel/types#PatchOpJson', z.string()),
  } satisfies InvocationDescriptor['parameters'][number])]),
  result: strictCodec('dsh-mcp-panel/types#PatchPreview', PATCH_PREVIEW_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** Result of `mcpPanel/writePatch`: the applied append, with audit facts. */
export interface PatchWriteResult {
  /** Absolute file the fragment was appended to. */
  file: string
  /** Absolute timestamped backup created before the append. */
  backupPath: string
  /** Which approval path authorized the write. */
  approvalPath: 'harness-approval' | 'unattended-write'
  /** Bytes appended. */
  bytes: number
  /** Operations applied (always 1). */
  ops: number
  /** What the user should do next (reload note). */
  note: string
}

/** Strict wire schema for {@link PatchWriteResult}. */
export const PATCH_WRITE_RESULT_SCHEMA = z.object({
  file: z.string(),
  backupPath: z.string(),
  approvalPath: z.union([z.literal('harness-approval'), z.literal('unattended-write')]),
  bytes: z.number().int(),
  ops: z.number().int(),
  note: z.string(),
})

/**
 * The `mcpPanel/writePatch` invocation descriptor: token-bound, consent-gated
 * append. The token parameter is required; the server never trusts a
 * caller-declared confirmation flag.
 */
export const MCP_PANEL_WRITE_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/writePatch',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'writePatch',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([
    Object.freeze({
      name: 'opJson',
      wire: 'opJson',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#PatchOpJson', z.string()),
    } satisfies InvocationDescriptor['parameters'][number]),
    Object.freeze({
      name: 'token',
      wire: 'token',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#PatchWriteToken', z.string()),
    } satisfies InvocationDescriptor['parameters'][number]),
    Object.freeze({
      name: 'sessionId',
      wire: 'sessionId',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#PatchWriteSessionId', z.string()),
      acceptsUndefined: true,
    } satisfies InvocationDescriptor['parameters'][number]),
  ]),
  result: strictCodec('dsh-mcp-panel/types#PatchWriteResult', PATCH_WRITE_RESULT_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** Result of `mcpPanel/openPatchFile`: the config file the opener launched. */
export interface PatchOpenResult {
  /** Absolute file that was handed to the platform opener. */
  file: string
}

/** Strict wire schema for {@link PatchOpenResult}. */
export const PATCH_OPEN_RESULT_SCHEMA = z.object({
  file: z.string(),
})

/** The `mcpPanel/openPatchFile` invocation descriptor: open the MCP config file. */
export const MCP_PANEL_OPEN_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/openPatchFile',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'openPatchFile',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([]),
  result: strictCodec('dsh-mcp-panel/types#PatchOpenResult', PATCH_OPEN_RESULT_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/** Result of `mcpPanel/callTool`: one trial call through the official pipeline. */
export interface McpTrialResultWire {
  /** Panel-assigned correlation id. */
  callId: string
  /** Whether the pipeline settled the call as an error. */
  isError: boolean
  /** Whether the JSON projection hit the display cap. */
  truncated: boolean
  /** Wall-clock duration of the pipeline run in ms. */
  durationMs: number
  /** Capped JSON of `{ value, content }` or `{ error, content }`. */
  resultJson: string
}

/** Strict wire schema for {@link McpTrialResultWire}. */
export const MCP_TRIAL_RESULT_SCHEMA = z.object({
  callId: z.string(),
  isError: z.boolean(),
  truncated: z.boolean(),
  durationMs: z.number().int(),
  resultJson: z.string(),
})

/** The `mcpPanel/callTool` invocation descriptor: official-pipeline trial call. */
export const MCP_PANEL_CALLTOOL_DESCRIPTOR = Object.freeze({
  id: 'dsh-mcp-panel#mcpPanel/callTool',
  service: 'mcpPanel',
  namespace: 'mcpPanel',
  method: 'callTool',
  invocation: Object.freeze({ kind: 'direct' }),
  parameters: Object.freeze([
    Object.freeze({
      name: 'requestJson',
      wire: 'requestJson',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#TrialRequestJson', z.string()),
    } satisfies InvocationDescriptor['parameters'][number]),
    Object.freeze({
      name: 'sessionId',
      wire: 'sessionId',
      source: 'json',
      codec: strictCodec('dsh-mcp-panel/types#TrialSessionId', z.string()),
      acceptsUndefined: true,
    } satisfies InvocationDescriptor['parameters'][number]),
  ]),
  result: strictCodec('dsh-mcp-panel/types#McpTrialResultWire', MCP_TRIAL_RESULT_SCHEMA),
  sourceLocation: Object.freeze({ file: 'src/wire.ts', line: 1, column: 1 }),
} as const) satisfies InvocationDescriptor

/**
 * The canonical invocation list both Typert faces register — the host
 * manifest and the client contribution share these exact descriptor objects,
 * so the two wire codecs can never drift apart.
 */
export const MCP_PANEL_INVOCATIONS = Object.freeze([
  MCP_PANEL_STATUS_DESCRIPTOR,
  MCP_PANEL_PROBE_DESCRIPTOR,
  MCP_PANEL_RESTART_DESCRIPTOR,
  MCP_PANEL_MANAGER_PREVIEW_DESCRIPTOR,
  MCP_PANEL_MANAGER_WRITE_DESCRIPTOR,
  MCP_PANEL_AUTH_START_DESCRIPTOR,
  MCP_PANEL_AUTH_CANCEL_DESCRIPTOR,
  MCP_PANEL_AUTH_SIGNOUT_DESCRIPTOR,
  MCP_PANEL_CREDENTIAL_STORE_DESCRIPTOR,
  MCP_PANEL_PREVIEW_DESCRIPTOR,
  MCP_PANEL_WRITE_DESCRIPTOR,
  MCP_PANEL_OPEN_DESCRIPTOR,
  MCP_PANEL_CALLTOOL_DESCRIPTOR,
])
