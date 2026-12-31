/**
 * The console's host service: assembles the MCP snapshot and serves it under
 * the `mcpPanel` Typert Remote namespace (`mcpPanel/status`), plus the three
 * console actions — `previewPatch` (render a CRUD operation),
 * `writePatch` (approval-gated append to the profile patch layer, with
 * automatic backup), and `callTool` (a tool trial through the OFFICIAL
 * `ctx.tools.execute` pipeline) — and the panel probe action.
 *
 * Data sources, all read-only:
 * - `ctx.mcpManager` (feature-detected; PRIMARY) — the official manager's
 *   server fleet, including `config.servers` entries and plugin registrations.
 * - `ctx.loader` — standalone mcp-client rows (FALLBACK for profiles without a
 *   manager) and the manager/server declaring rows when the service is absent.
 * - `ctx.tools.getAll()` (or `ctx.tools.schemas()` on the 0.2.2 host line,
 *   see {@link registeredToolSchemas}) / `ctx.tools.execute()` — registered
 *   `mcp__*` tools and the official execution pipeline (permission +
 *   approval + guards).
 * - the shipped upstream `mcp/status` seam — observed via {@link observe}.
 * - `ctx.jobs` — unowned `mcp-probe` background jobs (panel-only results).
 * - `ctx.approval` / `ctx.agents` — feature-detected approval routing.
 *
 * Connection status is reported honestly: without upstream observations the
 * view reads `unknown` with `statusSource: 'derived'`; the panel never infers
 * a connection state from tool-registry presence.
 *
 * Writes are APPEND-ONLY and never touch any file before the approval gate
 * passes; every write first copies the current patch layer to a timestamped
 * backup (see `src/write.ts`).
 *
 * @module dsh-mcp-panel/service
 */

import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { spawn } from 'node:child_process'
import type { Context } from '@deepseek-ai/cordis'
import type { McpManagedServerStatus } from '@deepseek-ai/dsh-mcp-manager/types'
import type { SettingsForms, SettingsPathOp } from '@deepseek-ai/dsh-settings'
import { principalOf, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type {} from '@deepseek-ai/cordis-plugin-loader'
// Type-only: activates the `ctx.jobs` Context merge; JobHooks types the
// manager-backed probe job built below.
import type { JobHooks } from '@deepseek-ai/dsh-jobs'
// Type-only: activates the `ctx.agents` Context merge (feature-detected at runtime).
import type {} from '@deepseek-ai/dsh-agent'
// Type-only: activates the `mcp-probe` JobKindMap extension.
import type {} from './probe.ts'
import {
  aggregateSnapshot,
  configViewOf,
  MCP_CLIENT_MODULE,
  serverNameOf,
  type McpLoaderRow,
} from './aggregate.ts'
import { groupMcpTools, type ToolSchemaFace } from './grouping.ts'
import {
  redactPatchOp,
  renderPatchFragment,
  resolvePatchOp,
  type McpPatchResolution,
  type ResolvedPatchOp,
} from './patch.ts'
import { appendPatchFragment } from './write.ts'
import {
  managerAuthorizationOf,
  managerEntryOf,
  managerProbeOf,
  managerRestartOf,
  mapManagerStatus,
  mapManagerAuthorization,
  readMcpManager,
} from './manager-source.ts'
import {
  managerEntryForAdd,
  managerEntryForEdit,
  parseManagerOperation,
  redactManagerEntry,
} from './manager-config.ts'
import { WriteTokenStore, WRITE_TOKEN_TTL_MS, type WriteTokenFailureReason } from './token.ts'
import { createTrialCaller, validateTrialRequest, RESOURCE_TOOL_NAMES, RESOURCE_TOOL_SET, type McpAgentRegistryFace, type McpTrialRequest } from './trial.ts'
import { probeJob, PROBE_KIND, type ProbeOutcome, type ProbeTarget } from './probe.ts'
import { sanitizeError, sanitizeText } from './sanitize.ts'
import { exportMcpConfigs, parseMcpConfigsImport } from './config-io.ts'
import type { McpServerStatus, McpStatusPhase } from './upstream.ts'
import type {
  McpCatalogEntryView,
  McpAuthorizationView,
  McpConnectionPhase,
  McpFiberPhase,
  McpPanelSnapshot,
  McpProbeView,
  McpStatusHistoryEntry,
  McpTrialResultWire,
  PatchOpenResult,
  PatchPreview,
  PatchWriteResult,
  ProbeStarted,
  RestartResult,
  ManagerPreview,
  ManagerWriteResult,
  CredentialStoreResult,
  ServerActionResult,
} from './wire.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** MCP management console snapshot + actions service (this package). */
    mcpPanel: McpPanelService
  }
}

/**
 * Runtime mirror of the Cordis `FiberState` const enum (numeric cross-package
 * const enums have no runtime import), projected to the wire phases.
 */
const FIBER_PHASE: Record<number, McpFiberPhase> = {
  0: 'pending',
  1: 'loading',
  2: 'active',
  3: 'failed',
  4: null,
  5: 'unloading',
}

/** The profile patch-layer filename the console writes (append-only). */
const PROFILE_PATCH_FILENAME = 'cordis.patch.yml'

/** Label prefix written by the `mcp_probe` tool and the panel probe action. */
const PROBE_LABEL_PREFIX = 'mcp_probe '

/**
 * One candidate MCP config layer for the "open config file" action.
 * `hasMcpRows` is a cheap content sniff (mcp-client or mcp-manager module
 * rows), used to prefer the layer that actually carries this profile's MCP
 * declarations over one that merely exists.
 */
export interface PatchOpenCandidate {
  /** Absolute file path. */
  readonly file: string
  /** Whether the file exists. */
  readonly exists: boolean
  /** Whether the content mentions an MCP declaration (client row or manager entry). */
  readonly hasMcpRows: boolean
}

/**
 * Choose which patch layer the open action targets: layers that carry MCP
 * declarations win (the last such layer — the global layer — wins ties, since
 * it is the profile-independent one users mean by "the MCP config file"); with
 * no MCP rows anywhere, the first existing layer opens. `null` = nothing to
 * open. Pure on purpose: unit-testable without touching the filesystem.
 *
 * @param candidates - profile layer first, global layer second.
 * @returns the file to open, or null when no candidate exists.
 */
export function choosePatchFileToOpen(candidates: ReadonlyArray<PatchOpenCandidate>): string | null {
  const present = candidates.filter(candidate => candidate.exists)
  if (present.length === 0) return null
  const withRows = present.filter(candidate => candidate.hasMcpRows)
  if (withRows.length > 0) return withRows[withRows.length - 1]!.file
  return present[0]!.file
}

/** The global cordis patch layer (`$DSH_HOME/cordis.patch.yml`, default `~/.dsh`). */
export function globalPatchFile(): string {
  const home = process.env['DSH_HOME']
  const dir = typeof home === 'string' && home !== '' ? home : join(homedir(), '.dsh')
  return join(dir, PROFILE_PATCH_FILENAME)
}

/**
 * Open one text file with the platform opener: `explorer.exe` (win32, hands the
 * file to the shell's default handler), `open -t` (darwin, default text
 * editor), `xdg-open` (linux). Fire-and-forget: an opener failure is logged,
 * never thrown into the panel. The path is always one this service computed
 * (never caller input), so the spawn carries no injection surface.
 *
 * @param ctx - host context for logging.
 * @param file - absolute path of an existing config layer.
 */
function openTextFile(ctx: Context, file: string): void {
  const platform = process.platform
  const command = platform === 'win32' ? 'explorer.exe' : platform === 'darwin' ? 'open' : 'xdg-open'
  const args = platform === 'darwin' ? ['-t', file] : [file]
  try {
    const child = spawn(command, args, { detached: true, stdio: 'ignore' })
    child.on('error', (error) => { ctx.logger('dsh-mcp-panel').warn(`opening ${file} with ${command} failed: ${String(error)}`) })
    child.unref()
  } catch (error) {
    ctx.logger('dsh-mcp-panel').warn(`spawning ${command} failed: ${String(error)}`)
  }
}

/**
 * Supervisor phases this panel understands. Upstream payloads are
 * unvalidated runtime data (any plugin can emit `mcp/status`): a payload
 * whose required fields do not match the wire codec would otherwise be
 * stored verbatim and later REJECT the whole `mcpPanel/status` snapshot on
 * the strict Typert codec, taking down the panel over one bad event.
 */
const KNOWN_PHASES: ReadonlySet<string> = new Set(['connecting', 'connected', 'waiting', 'exhausted', 'disposed'])

/** Background-job statuses the panel displays; anything else reads `unknown`. */
const KNOWN_JOB_STATUSES: ReadonlySet<string> = new Set(['running', 'stopping', 'completed', 'killed', 'failed'])

/**
 * Structural face of the approval seam (`@deepseek-ai/dsh-user-approval`),
 * feature-detected so the panel never hard-depends on the approval package.
 * The real service's `request` throws when no turn is open; the panel checks
 * turn state before asking and never lets an approval failure fall through
 * to an ungated write.
 */
interface ApprovalSeamFace {
  request(req: {
    agent: unknown
    toolName: string
    reason?: string
    signal?: AbortSignal
  }): Promise<unknown>
}

/** The one approval outcome that authorizes a write. */
const ALLOWED_ONCE = 'allowed-once'

/** Upstream `mcp/status` is untrusted runtime data from any plugin; bound its free-text fields. */
const MAX_STATUS_ERROR_CHARS = 2_048
const MAX_STATUS_STDERR_CHARS = 8_192
/** Most recent manager/legacy status transitions retained per server. */
const MAX_STATUS_HISTORY = 12

/** Truncate one upstream status string to its display bound, marking cuts with an ellipsis. */
function boundedStatusText(text: string, maxChars: number): string {
  return text.length <= maxChars ? text : `${text.slice(0, maxChars - 1)}…`
}

/** Structured audit record emitted immediately before a profile fragment lands. */
export interface ProfileWriteAudit {
  /** Stable event tag for host log filters. */
  readonly event: 'mcp-panel.profile-write'
  /** ISO timestamp of the append attempt. */
  readonly at: string
  /** Absolute target patch layer. */
  readonly file: string
  /** Absolute pre-write backup. */
  readonly backupPath: string
  /** Operation kind (`add` / `edit` / `disable` / `enable`). */
  readonly op: ResolvedPatchOp['kind']
  /** Target loader entry id. */
  readonly entryId: string
  /** Which consent path authorized this write. */
  readonly approvalPath: PatchWriteResult['approvalPath']
  /** Audit-safe id of the redeemed preview token (never the bearer value). */
  readonly tokenId: string
  /** Session id supplied by the caller, or null. */
  readonly sessionId: string | null
}

/** Service-level runtime settings; the plugin passes its resolved config in. */
export interface McpPanelServiceConfig {
  /** Per-probe timeout in milliseconds. */
  probeTimeoutMs: number
  /** Cap on probe records shown in the panel. */
  maxProbes: number
  /** Suggested panel refresh interval in ms (0 = on demand). */
  refreshIntervalMs: number
  /** Whether the passive probe loop runs. */
  passiveProbeEnabled: boolean
  /** Passive probe interval in milliseconds. */
  passiveProbeIntervalMs: number
  /** Whether the tool trial console is enabled. */
  trialEnabled: boolean
  /** Panel-side deadline for one trial tool call. */
  trialTimeoutMs: number
  /** Cap on the trial result payload in chars. */
  trialMaxResultChars: number
  /** Whether profile-patch writes are allowed at all. */
  writeEnabled: boolean
  /** Whether unattended (no running agent) settings-page writes are allowed. */
  allowUnattendedWrites: boolean
  /** Whether each write is verified against the loader's re-applied state before success. */
  writeVerifyEnabled: boolean
  /** Polling budget for write verification in ms. */
  writeVerifyTimeoutMs: number
  /** Number of patch backups retained per write. */
  backupCount: number
  /** Merged recommended MCP server directory (built-in + user overlay). */
  catalog: readonly McpCatalogEntryView[]
}

/** Defaults for direct (non-Loader) service construction. */
const DEFAULT_SERVICE_CONFIG: McpPanelServiceConfig = {
  probeTimeoutMs: 10_000,
  maxProbes: 10,
  refreshIntervalMs: 0,
  passiveProbeEnabled: false,
  passiveProbeIntervalMs: 60_000,
  trialEnabled: true,
  trialTimeoutMs: 120_000,
  trialMaxResultChars: 60_000,
  writeEnabled: false,
  allowUnattendedWrites: false,
  writeVerifyEnabled: true,
  writeVerifyTimeoutMs: 3_000,
  backupCount: 5,
  catalog: [],
}

/**
 * Whether the agent is running a turn right now (approval precondition).
 *
 * The previous implementation scanned the session event log for
 * `turn/start`/`turn/end` through the deprecated synchronous event-snapshot
 * read, which the 0.1.6 line prohibits for new calls; `agent.status` publishes
 * the same fact without touching the log API. The condition stays
 * conservative: the caller additionally requires the approval seam to be
 * present, so a host without that seam never silently becomes "no approval
 * needed" — it falls back to the explicit UI confirmation path instead.
 */
function isAgentRunning(agent: unknown): boolean {
  try {
    return (agent as { status?: unknown } | null)?.status === 'running'
  } catch {
    // A hostile agent shape must never crash the gate — treat as not running.
    return false
  }
}

/**
 * Structural face of the CURRENT tool registry line: `getAll()` lists the
 * registered definitions and first shipped in
 * `@deepseek-ai/dsh-tools@0.2.3-alpha.4`.
 */
interface ToolSnapshotSource {
  getAll?: () => readonly ToolSchemaFace[] | undefined
}

/**
 * Structural face of the 0.2.2 tool registry line: it exposes `schemas()`
 * only (the projected `{ name, description, parameters }` shape) and no
 * `getAll()` at all.
 */
interface LegacyToolSchemaSource {
  schemas?: () => readonly LegacyToolSchema[] | undefined
}

/** One `schemas()` projection as the old host line returns it. */
interface LegacyToolSchema {
  readonly name?: unknown
  readonly description?: unknown
  readonly parameters?: unknown
  readonly output?: unknown
}

/**
 * Read the registered tool list across host lines WITHOUT assuming a single
 * registry API. Current hosts keep their `getAll()` definitions untouched;
 * when `getAll()` is absent — the 0.2.2 host line (`@deepseek-ai/dsh-tools@0.2.2-rc.5`,
 * the current npm stable line, e.g. DSH Desktop 0.14.1) exposes `schemas()`
 * only — the projected schemas are adapted to the same minimal
 * `{ name, description }` face the panel groups, so the snapshot's tool
 * inventory, resource detection, and per-server tool counts keep working.
 * Unknown or partially shaped registry faces read as no tools; `status()`
 * must never throw over a registry shape (issue #68).
 *
 * @param tools - the `ctx.tools` service (unvalidated runtime face).
 * @returns the registered tool schemas, or an empty list when no read is available.
 */
export function registeredToolSchemas(tools: unknown): readonly ToolSchemaFace[] {
  if (tools === null || (typeof tools !== 'object' && typeof tools !== 'function')) return []
  const candidate = tools as ToolSnapshotSource & LegacyToolSchemaSource
  if (typeof candidate.getAll === 'function') {
    const definitions = candidate.getAll()
    return Array.isArray(definitions) ? definitions : []
  }
  if (typeof candidate.schemas !== 'function') return []
  const schemas = candidate.schemas()
  if (!Array.isArray(schemas)) return []
  const faces: ToolSchemaFace[] = []
  for (const schema of schemas) {
    if (typeof schema !== 'object' || schema === null) continue
    const { name, description, parameters, output } = schema
    if (typeof name !== 'string' || name === '') continue
    faces.push({
      name,
      description: typeof description === 'string' ? description : '',
      ...(parameters === undefined ? {} : { parameters }),
      ...(output === undefined ? {} : { output }),
    })
  }
  return faces
}

/** MCP management console service, exported over the `mcpPanel` Remote namespace. */
export class McpPanelService extends TypertRemoteService {
  static inject = ['loader', 'tools']

  /** Latest upstream payload per server namespace. */
  private readonly statuses = new Map<string, McpServerStatus>()
  /** Cumulative reconnect attempts observed per server namespace. */
  private readonly reconnects = new Map<string, number>()
  /**
   * Highest `attempt` already counted per server, so re-observing the same
   * payload (HMR remount, event + query seed of one transition) never double
   * counts a reconnect.
   */
  private readonly countedAttempts = new Map<string, number>()
  /** Epoch ms of the latest upstream event receipt per server namespace. */
  private readonly observedAt = new Map<string, number>()
  /** Bounded connection-transition history per server namespace. */
  private readonly statusHistory = new Map<string, McpStatusHistoryEntry[]>()
  /** Latest passive-probe reachability per server namespace. */
  private readonly probeStates = new Map<string, { state: 'reachable' | 'unreachable'; checkedAt: number }>()
  /** Advertised raw tool names returned by the latest manager probe per server. */
  private readonly probeToolNames = new Map<string, readonly string[]>()

  /** The trial caller with this instance's own callId sequence. */
  private readonly trialCaller = createTrialCaller()
  /** Preview tokens minted by this instance (burned once, five-minute TTL). */
  private readonly writeTokens = new WriteTokenStore()
  /** Passive-probe loop guard: one sweep at a time. */
  private passiveRunning = false

  /**
   * @param ctx - context carrying the loader and tool registry.
   * @param config - resolved runtime settings; defaults apply for direct construction.
   */
  constructor(ctx: Context, private readonly config: McpPanelServiceConfig = DEFAULT_SERVICE_CONFIG) {
    super(ctx, 'mcpPanel')
    if (config.passiveProbeEnabled) {
      const fiber = (ctx as { fiber?: { isDisposed?: boolean; signal?: AbortSignal; task?: <T>(p: PromiseLike<T>) => PromiseLike<T> } }).fiber
      let disposed = false
      const timer = setInterval(() => {
        if (disposed || fiber?.isDisposed || fiber?.signal?.aborted) return
        const probeTask = this.runPassiveProbes()
        if (typeof fiber?.task === 'function') {
          fiber.task(probeTask)
        } else {
          void probeTask
        }
      }, config.passiveProbeIntervalMs)
      // An armed probe timer must never hold the process open on its own.
      timer.unref?.()
      ctx.effect(() => () => {
        disposed = true
        clearInterval(timer)
      }, 'dsh-mcp-panel: passive probe loop')
    }
  }

  /**
   * Record one upstream `mcp/status` payload (event or query-seed). Payloads
   * are validated before storage — they are unvalidated runtime data and a
   * malformed one must never poison the strict wire codec downstream. A
   * `connecting` payload with a strictly increasing attempt counts one
   * reconnect; re-observing the same payload never double counts.
   *
   * @param payload - post-transition status facts.
   */
  observe(payload: McpServerStatus): void {
    if (typeof payload !== 'object' || payload === null) return
    const { serverName, phase, attempt, maxAttempts, toolCount } = payload
    if (typeof serverName !== 'string' || serverName === '') return
    if (typeof phase !== 'string' || !KNOWN_PHASES.has(phase)) return
    if (!Number.isFinite(attempt) || !Number.isFinite(maxAttempts) || !Number.isFinite(toolCount)) return
    // Normalize into the exact shape the wire codec accepts; optional fields
    // drop when they are not codec-shaped instead of rejecting the snapshot.
    const clean: McpServerStatus = {
      serverName,
      phase: phase as McpStatusPhase,
      attempt: Math.floor(attempt),
      maxAttempts: Math.floor(maxAttempts),
      toolCount: Math.floor(toolCount),
      ...(Number.isFinite(payload.delayMs) ? { delayMs: Math.floor(payload.delayMs as number) } : {}),
      ...(typeof payload.error === 'string' ? { error: boundedStatusText(payload.error, MAX_STATUS_ERROR_CHARS) } : {}),
      ...(Number.isFinite(payload.connectedAt) ? { connectedAt: Math.floor(payload.connectedAt as number) } : {}),
      // Proposed upstream diagnostics extension: kept only when shaped.
      ...(Number.isFinite(payload.exitCode) ? { exitCode: Math.floor(payload.exitCode as number) } : {}),
      ...(typeof payload.stderrTail === 'string' ? { stderrTail: boundedStatusText(payload.stderrTail, MAX_STATUS_STDERR_CHARS) } : {}),
    }
    this.statuses.set(serverName, clean)
    this.observedAt.set(serverName, Date.now())
    if (clean.phase === 'connecting' && clean.attempt > 0) {
      const counted = this.countedAttempts.get(serverName) ?? 0
      if (clean.attempt > counted) {
        this.countedAttempts.set(serverName, clean.attempt)
        this.reconnects.set(serverName, (this.reconnects.get(serverName) ?? 0) + 1)
      }
    } else if (clean.phase === 'connected' || clean.phase === 'disposed') {
      // A recovery or teardown resets the counter so the next outage counts
      // from attempt 1 again. `waiting`/`exhausted` keep it: those phases
      // carry the ongoing outage's attempt and must not re-arm counting.
      this.countedAttempts.set(serverName, 0)
    }
    this.rememberStatus(serverName, clean.phase, null)
  }

  /**
   * Record one official manager status transition. Reconnect attempts are
   * counted from the manager's attempt counters, and the event itself marks
   * when the panel last observed a transition (the manager list is read live
   * by {@link status}, so only the cumulative counters need their own cache).
   *
   * @param serverName - manager server key.
   * @param payload - the manager status emitted after one transition.
   */
  observeManagerStatus(serverName: string, payload: McpManagedServerStatus): void {
    if (typeof serverName !== 'string' || serverName === '') return
    if (typeof payload !== 'object' || payload === null) return
    const record = payload as Record<string, unknown>
    const state = record['state']
    if (typeof state !== 'string') return
    this.observedAt.set(serverName, Date.now())
    const attempt = typeof record['attempt'] === 'number' && Number.isFinite(record['attempt'])
      ? Math.floor(record['attempt'])
      : -1
    if ((state === 'connecting' || state === 'reconnecting') && attempt > 0) {
      const counted = this.countedAttempts.get(serverName) ?? 0
      if (attempt > counted) {
        this.countedAttempts.set(serverName, attempt)
        this.reconnects.set(serverName, (this.reconnects.get(serverName) ?? 0) + 1)
      }
    } else if (state === 'connected' || state === 'closed' || state === 'disabled') {
      this.countedAttempts.set(serverName, 0)
    }
    const facts = mapManagerStatus(payload, Date.now(), undefined)
    if (facts !== null) this.rememberStatus(serverName, facts.phase, facts.failure ?? facts.waitingReason)
  }

  /** Append one bounded, secret-free transition to a server's in-memory history. */
  private rememberStatus(serverName: string, phase: McpConnectionPhase, detail: string | null): void {
    const current = this.statusHistory.get(serverName) ?? []
    const next = [...current, { at: Date.now(), phase, detail }]
    this.statusHistory.set(serverName, next.slice(-MAX_STATUS_HISTORY))
  }

  /**
   * Assemble the current snapshot. Read-only: touches no configuration file
   * and mutates no registry. Exported on the wire by the `mcpPanel/status`
   * invocation descriptor in `./wire.ts` (registered through the package's
   * `./typert` manifest) — no method decorator, so the built bundle stays
   * plain ESM.
   *
   * @returns the wire snapshot (validated by the strict Typert codec on both faces).
   */
  status(): McpPanelSnapshot {
    const manager = readMcpManager(this.ctx)
    const rows: McpLoaderRow[] = []
    for (const entry of this.ctx.loader.entries()) {
      if (entry.options.name !== MCP_CLIENT_MODULE) continue
      rows.push({
        // options.id is the user-written patch id (entry.id prefixes enclosing
        // group ids such as `include:`), so patch suggestions match on reload.
        entryId: entry.options.id,
        disabled: entry.disabled,
        fiberPhase: entry.fiber === undefined ? null : FIBER_PHASE[entry.fiber.state] ?? null,
        config: entry.options.config,
      })
    }
    const schemas = registeredToolSchemas(this.ctx.tools)
    const configuredNames = [...new Set([
      ...manager.servers.map(server => server.name),
      ...rows.map(row => serverNameOf(row.config, `entry:${row.entryId}`)),
    ])]
    const groups = groupMcpTools(schemas, configuredNames)
    // Resources are bridged by the SHIPPED `@deepseek-ai/dsh-mcp-resources`
    // service (mounted by the base bundle): the official client registers each
    // connection's provider, and the package owns the three shared tools. The
    // console feature-detects the service AND the registered tools; Prompts
    // remain deferred upstream, so their capability stays false.
    const schemaList = Array.from(schemas)
    const registeredResourceTools = schemaList
      .filter(schema => RESOURCE_TOOL_SET.has(schema.name))
      .map(schema => schema.name)
    const resourcesAvailable = this.ctx.get('mcpResources') !== undefined
      && RESOURCE_TOOL_NAMES.every(name => registeredResourceTools.includes(name))
    return aggregateSnapshot({
      rows,
      manager,
      groups,
      facts: {
        statuses: this.statuses,
        reconnects: this.reconnects,
        observedAt: this.observedAt,
        probeStates: this.probeStates,
        probeToolNames: this.probeToolNames,
        history: this.statusHistory,
      },
      probes: this.probeViews(),
      patchFile: this.patchFile(),
      refreshIntervalMs: this.config.refreshIntervalMs,
      capabilities: {
        resources: { available: resourcesAvailable },
        prompts: { available: false },
      },
      trial: {
        enabled: this.config.trialEnabled,
        timeoutMs: this.config.trialTimeoutMs,
        maxResultChars: this.config.trialMaxResultChars,
      },
      writeEnabled: this.config.writeEnabled,
      catalog: this.config.catalog,
    })
  }

  /**
   * Start a one-shot connectivity probe of one configured MCP server
   * (streamable-http or stdio) as an UNOWNED background job — panel-only,
   * like the `mcp_probe` tool, but callable from the settings tab. Exported
   * on the wire by the `mcpPanel/probe` invocation descriptor.
   *
   * @param serverName - configured namespace.
   * @returns the started job id and where the result lands.
   */
  probe(serverName: string): ProbeStarted {
    this.requireOwner()
    const jobs = this.ctx.get('jobs')
    if (jobs === undefined) {
      throw new Error('dsh-mcp-panel: ctx.jobs is not composed — the panel probe action needs a background-job registry')
    }
    // Resolve the source only after the job registry exists: creating hooks
    // can start a probe timer, so a failed registration must not leak it.
    const hooks = this.probeJobHooks(serverName, this.config.probeTimeoutMs)
    const jobId = jobs.start({
      kind: PROBE_KIND,
      label: `mcp_probe ${serverName}`,
      // Unowned: no model completion notice, readable by the panel only.
      run: () => hooks,
    })
    return {
      jobId,
      note: 'Probe results are panel-only: Plugins → MCP.',
    }
  }

  /**
   * Resolve one server's probe implementation without starting a job. Manager
   * ownership wins over a standalone Loader row of the same name, matching
   * the snapshot's source priority; the manager probe uses the official host
   * validation, template expansion, and OAuth handling.
   *
   * @param serverName - configured namespace.
   * @param timeoutMs - panel-side probe budget.
   * @returns background-job hooks that settle only sanitized display facts.
   */
  probeJobHooks(serverName: string, timeoutMs: number): JobHooks {
    const managerProbe = this.managerProbeFor(serverName)
    if (managerProbe !== undefined) {
      return managerProbeJob((name, options) => managerProbe(name, options).then((raw) => {
        const toolNames = managerProbeToolNames(raw)
        if (toolNames !== undefined) this.probeToolNames.set(serverName, toolNames)
        return raw
      }), serverName, timeoutMs)
    }
    const target = this.probeSpec(serverName)
    if (target !== undefined) return probeJob(target, timeoutMs)
    throw new Error(`dsh-mcp-panel: "${serverName}" is not a configured MCP server (manager-owned, streamable-http, or stdio)`)
  }

  /**
   * Rebuild one manager-owned server through the official manager. This is
   * the recovery operation for a reconnect budget that ran out; it is not a
   * configuration write and therefore does not require `writeEnabled`.
   *
   * @param serverName - manager server key.
   * @returns the rebuilt server key.
   * @throws when the manager or its restart operation is absent, or the name
   *   is not a manager-owned server.
   */
  async restart(serverName: string): Promise<RestartResult> {
    this.requireOwner()
    const restart = managerRestartOf(this.ctx)
    if (restart === undefined) {
      throw new Error('dsh-mcp-panel: @deepseek-ai/dsh-mcp-manager restart is unavailable in this profile')
    }
    const read = readMcpManager(this.ctx)
    if (read.mode === 'absent' || !read.readable || !read.servers.some(server => server.name === serverName)) {
      throw new Error(`dsh-mcp-panel: "${serverName}" is not a manager-owned MCP server — restart only applies to @deepseek-ai/dsh-mcp-manager entries`)
    }
    await restart(serverName)
    this.probeToolNames.delete(serverName)
    return { serverName }
  }

  /**
   * Review one manager `config.servers` operation without writing. The
   * resulting review is secret-redacted; the token binds the operation, the
   * manager Settings namespace, and the exact Settings revision.
   *
   * @param opJson - manager operation JSON (add/edit/remove/enable/disable).
   * @returns review text, Settings namespace/revision, and a one-time token.
   */
  previewManager(opJson: string): ManagerPreview {
    this.requireOwner()
    const op = parseManagerOperation(opJson)
    const state = this.managerSettingsState()
    const prepared = this.prepareManagerOperation(op, state.servers)
    const token = this.writeTokens.issue(this.managerCanonical(state.namespace, state.revision, opJson))
    return {
      preview: prepared.preview,
      namespace: state.namespace,
      revision: state.revision,
      token: token.token,
      tokenExpiresAt: token.expiresAt,
    }
  }

  /**
   * Apply one reviewed manager operation through the official Settings
   * service. The manager adds no write method; Settings path operations
   * preserve other servers, retain inheritance, validate against the official
   * manager schema, and serialize with the profile's other editors.
   *
   * @param opJson - the same operation JSON that was previewed.
   * @param token - preview token bound to the operation and revision.
   * @param revision - Settings revision returned by the preview.
   * @param sessionId - optional current session for approval routing.
   * @returns the mutated namespace, approval path, and post-write note.
   */
  async writeManager(
    opJson: string,
    token: string,
    revision: number,
    sessionId: string | undefined,
  ): Promise<ManagerWriteResult> {
    this.requireOwner()
    if (!this.config.writeEnabled) {
      throw new Error(
        'dsh-mcp-panel: manager writes are disabled (config.writeEnabled: false) — '
        + 'enable profile writes explicitly before changing MCP manager configuration',
      )
    }
    const state = this.managerSettingsState()
    const check = this.writeTokens.consume(token, () => this.managerCanonical(state.namespace, revision, opJson))
    if (!check.ok) throw new Error(this.tokenErrorMessage(check.reason))
    const op = parseManagerOperation(opJson)
    const prepared = this.prepareManagerOperation(op, state.servers)
    const approvalPath = await this.authorizeWrite(op.kind, sessionId, `compose the MCP manager config (${op.kind})`)
    await state.settings.mutate(state.namespace, prepared.ops, revision)
    this.probeToolNames.delete(op.serverName)
    return {
      namespace: state.namespace,
      approvalPath,
      note: 'MCP manager configuration written through @deepseek-ai/dsh-settings; the official configuration editor owns validation, locking, and rollback.',
    }
  }

  /** Canonical token payload shared by manager preview and write. */
  private managerCanonical(namespace: string, revision: number, opJson: string): string {
    return JSON.stringify({ surface: 'manager', namespace, revision, opJson })
  }

  /**
   * Read the manager row's Settings descriptor and its current `servers`
   * dictionary. The manager's volatile `servers` path is what Settings
   * exposes; other manager fields are not editable here.
   */
  private managerSettingsState(): {
    settings: SettingsForms
    namespace: string
    revision: number
    servers: Record<string, unknown>
  } {
    const settings = this.ctx.get('settings') as SettingsForms | undefined
    if (settings === undefined) {
      throw new Error('dsh-mcp-panel: ctx.settings is not composed — manager config writes need @deepseek-ai/dsh-settings')
    }
    const manager = managerEntryOf(this.ctx)
    if (manager === undefined) {
      throw new Error('dsh-mcp-panel: no @deepseek-ai/dsh-mcp-manager row is composed in this profile')
    }
    const descriptor = settings.describe().find(entry => entry.ns === manager.entryId)
    if (descriptor === undefined) {
      throw new Error(`dsh-mcp-panel: the manager Settings namespace "${manager.entryId}" is not served by this profile`)
    }
    const value = typeof descriptor.value === 'object' && descriptor.value !== null && !Array.isArray(descriptor.value)
      ? descriptor.value as Record<string, unknown>
      : {}
    const serversValue = value['servers']
    const servers = typeof serversValue === 'object' && serversValue !== null && !Array.isArray(serversValue)
      ? serversValue as Record<string, unknown>
      : {}
    return { settings, namespace: manager.entryId, revision: descriptor.revision, servers }
  }

  /**
   * Validate one manager operation against the current Settings dictionary and
   * turn it into `SettingsPathOp[]` plus a redacted review. Add refuses names
   * already owned by a manager registration or standalone client row, so the
   * console cannot create a shadowed server.
   */
  private prepareManagerOperation(
    op: ReturnType<typeof parseManagerOperation>,
    servers: Record<string, unknown>,
  ): { preview: string; ops: SettingsPathOp[] } {
    if (op.kind === 'add' || op.kind === 'edit') {
      const config = op.config
      if (op.kind === 'add') {
        const collision = new Set<string>(Object.keys(servers))
        for (const entry of readMcpManager(this.ctx).servers) collision.add(entry.name)
        for (const entry of this.ctx.loader.entries()) {
          if (entry.options.name !== MCP_CLIENT_MODULE) continue
          collision.add(serverNameOf(entry.options.config, `entry:${entry.options.id}`))
        }
        if (collision.has(op.serverName)) {
          throw new Error(`dsh-mcp-panel: "${op.serverName}" already names a manager or standalone server — choose another serverName`)
        }
      } else if (servers[op.serverName] === undefined) {
        throw new Error(`dsh-mcp-panel: manager server "${op.serverName}" is not a config.servers entry`)
      }
      const entry = op.kind === 'add'
        ? managerEntryForAdd(config, op.enabled ?? true)
        : managerEntryForEdit(
            servers[op.serverName],
            config,
            configViewOf(servers[op.serverName], op.serverName),
            op.enabled ?? enabledOf(servers[op.serverName]),
          )
      return {
        preview: JSON.stringify({ [op.serverName]: redactManagerEntry(entry) }, null, 2),
        ops: [{ op: 'set', path: ['servers', op.serverName], value: entry }],
      }
    }
    if (servers[op.serverName] === undefined) {
      throw new Error(`dsh-mcp-panel: manager server "${op.serverName}" is not a config.servers entry`)
    }
    if (op.kind === 'remove') {
      return {
        preview: JSON.stringify({ remove: op.serverName, previous: redactManagerEntry(servers[op.serverName] as Record<string, unknown>) }, null, 2),
        ops: [{ op: 'unset', path: ['servers', op.serverName] }],
      }
    }
    const enabled = op.kind === 'enable'
    return {
      preview: JSON.stringify({ [op.serverName]: { enabled } }, null, 2),
      ops: [{ op: 'set', path: ['servers', op.serverName, 'enabled'], value: enabled }],
    }
  }

  /** The manager's probe operation for one manager-owned server, or undefined. */
  private managerProbeFor(serverName: string): ManagerProbeFace | undefined {
    const read = readMcpManager(this.ctx)
    if (read.mode === 'absent' || !read.readable) return undefined
    if (!read.servers.some(server => server.name === serverName)) return undefined
    return managerProbeOf(this.ctx)
  }

  /**
   * Start explicit OAuth authorization for one manager-owned entry. This is
   * an owner-only action that writes a credential grant, so the panel's
   * `writeEnabled` kill switch also applies.
   *
   * @param serverName - manager server key.
   * @returns the current authorization attempt (with its browser URL), or null.
   */
  async startAuthorization(serverName: string): Promise<McpAuthorizationView | null> {
    this.requireOwner()
    if (!this.config.writeEnabled) {
      throw new Error('dsh-mcp-panel: OAuth actions are disabled while config.writeEnabled is false')
    }
    const authorization = managerAuthorizationOf(this.ctx)
    if (authorization === undefined) {
      throw new Error('dsh-mcp-panel: @deepseek-ai/dsh-mcp-manager explicit OAuth operations are unavailable')
    }
    return authorizationViewOf(await authorization.start(serverName))
  }

  /**
   * Cancel one in-flight authorization attempt. Cancellation is allowed even
   * while writes are switched off, because it stops pending work rather than
   * starting it.
   *
   * @param serverName - manager server key.
   * @param attemptId - the attempt id from the current snapshot.
   * @returns the target server.
   */
  async cancelAuthorization(serverName: string, attemptId: string): Promise<ServerActionResult> {
    this.requireOwner()
    if (attemptId === '') throw new Error('dsh-mcp-panel: attemptId is required')
    const authorization = managerAuthorizationOf(this.ctx)
    if (authorization === undefined) {
      throw new Error('dsh-mcp-panel: @deepseek-ai/dsh-mcp-manager explicit OAuth operations are unavailable')
    }
    await authorization.cancel(serverName, attemptId)
    return { serverName }
  }

  /**
   * Drain authorization and delete the local OAuth grant. The grant can be
   * re-authorized later; client registration is retained by the manager.
   *
   * @param serverName - manager server key.
   * @returns the target server.
   */
  async signOut(serverName: string): Promise<ServerActionResult> {
    this.requireOwner()
    if (!this.config.writeEnabled) {
      throw new Error('dsh-mcp-panel: OAuth actions are disabled while config.writeEnabled is false')
    }
    const authorization = managerAuthorizationOf(this.ctx)
    if (authorization === undefined) {
      throw new Error('dsh-mcp-panel: @deepseek-ai/dsh-mcp-manager explicit OAuth operations are unavailable')
    }
    await authorization.signOut(serverName)
    return { serverName }
  }

  /**
   * Store one credential value for use in manager env/header templates
   * (`${credential:REF}`). The value crosses the owner-only Remote in this
   * direction and is never returned; the official credentials provider owns
   * durable storage.
   *
   * @param ref - environment-variable-shaped credential reference.
   * @param value - secret value; empty values are refused.
   * @returns the stored reference name.
   */
  async storeCredential(ref: string, value: string): Promise<CredentialStoreResult> {
    this.requireOwner()
    if (!this.config.writeEnabled) {
      throw new Error('dsh-mcp-panel: credential writes are disabled while config.writeEnabled is false')
    }
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/u.test(ref)) {
      throw new Error('dsh-mcp-panel: credential reference must be a POSIX identifier (letters, digits, underscore)')
    }
    if (value === '') throw new Error('dsh-mcp-panel: credential value must not be empty')
    if (value.length > 65_536) throw new Error('dsh-mcp-panel: credential value is too large')
    const credentials = this.ctx.get('credentials') as { set?: (ref: string, value: string) => Promise<void> } | undefined
    if (credentials === undefined || typeof credentials.set !== 'function') {
      throw new Error('dsh-mcp-panel: ctx.credentials is not composed — storing credentials needs a credentials provider')
    }
    await credentials.set(ref, value)
    return { ref }
  }

  /**
   * Render one CRUD operation as its append-only patch fragment WITHOUT
   * touching any file. Exported by `mcpPanel/previewPatch`; the editor uses
   * it for the copy-to-clipboard path and the confirm review.
   *
   * The returned fragment is display-safe: values preserved from the existing
   * row (`keepEnv`/`keepHeaders`) render as `***`, while the token commits to
   * the RAW fragment the host would append. The token is a two-step integrity
   * ticket, not human proof — authorization happens in {@link writePatch}.
   *
   * @param opJson - JSON of the operation (add / edit / disable / enable).
   * @returns the redacted fragment, target file, operation count, and token.
   */
  previewPatch(opJson: string): PatchPreview {
    this.requireOwner()
    const resolution = this.resolveOp(opJson)
    if (!resolution.ok) throw this.issueError(resolution)
    const now = new Date()
    const issued = this.writeTokens.issue(renderPatchFragment(resolution.op, now), now.getTime())
    return {
      fragment: renderPatchFragment(redactPatchOp(resolution.op), now),
      file: this.patchFile(),
      ops: 1,
      token: issued.token,
      tokenExpiresAt: issued.expiresAt,
    }
  }

  /**
   * Append one CRUD operation to the profile patch layer under an explicit
   * consent gate. Order: kill switch → resolve against loader facts → redeem
   * the preview token → APPROVE → backup → audit → append → verify (rollback
   * on failure).
   *
   * The two-step token is NOT consent: `previewPatch` mints it, so any caller
   * that can preview can also obtain one. It burns on first use, expires after
   * five minutes, and binds the write to the exact RAW fragment resolved from
   * the reviewed operation. Actual authorization:
   *
   * - `writeEnabled: false` rejects every write up front (default).
   * - If a running agent is bound to `sessionId`, the write asks through
   *   `ctx.approval.request` — only `allowed-once` proceeds. The caller's
   *   claims are irrelevant; a missing approval seam fails closed.
   * - With no running agent (settings-page writes happen outside a turn),
   *   `allowUnattendedWrites: true` is required. Enabling it trusts every code
   *   path that can reach the same settings page with write authority.
   * - The token is redeemed before the approval prompt and before any file
   *   mutation, so a refused write cannot replay it.
   *
   * @param opJson - JSON of the operation.
   * @param token - one-time token from `previewPatch` for this exact operation.
   * @param sessionId - optional current session for approval routing.
   * @returns the applied write with audit facts.
   */
  async writePatch(opJson: string, token: string, sessionId: string | undefined): Promise<PatchWriteResult> {
    this.requireOwner()
    if (!this.config.writeEnabled) {
      throw new Error(
        'dsh-mcp-panel: profile writes are disabled (config.writeEnabled: false, the default) — '
        + 'a profile patch can add a stdio command the host spawns, so writes must be enabled explicitly with writeEnabled: true',
      )
    }
    const file = this.patchFile()
    if (file === null) {
      throw new Error('dsh-mcp-panel: the profile patch path is unknown (no ctx.baseUrl) — cannot write')
    }
    const resolution = this.resolveOp(opJson)
    if (!resolution.ok) throw this.issueError(resolution)
    // Burn the two-step ticket before any approval prompt or file mutation:
    // even a signed-in caller cannot reuse a reviewed preview.
    const grant = this.writeTokens.consume(token, issuedAt => renderPatchFragment(resolution.op, new Date(issuedAt)))
    if (!grant.ok) throw new Error(this.tokenErrorMessage(grant.reason))

    const approvalPath = await this.authorizeWrite(resolution.op.kind, sessionId)
    const appended = await appendPatchFragment(file, grant.fragment, this.config.backupCount, {
      beforeAppend: ({ backupPath }) => {
        this.auditProfileWrite({
          file,
          backupPath,
          op: resolution.op.kind,
          entryId: resolution.op.entryId,
          approvalPath,
          tokenId: grant.tokenId,
          sessionId,
        })
      },
    })
    // Issue #27 hardening: the loader dialect previously skipped the emitted
    // `- set:` fragments silently. The web profile hot-reloads patch edits, so
    // verify the loader actually re-applied the operation before reporting
    // success; a skipped patch (wrong dialect, a row living in a layer this
    // file cannot target, or a name mismatch) reads as a failure AND restores
    // this write's backup so the file never keeps a fragment nothing applied.
    if (this.config.writeVerifyEnabled) {
      try {
        await this.verifyWrite(resolution.op)
      } catch (error) {
        const rollback = await appended.restore()
        const logger = this.ctx.logger('dsh-mcp-panel')
        if (rollback.restored) logger.warn(`profile write verification failed; rolled back: ${rollback.detail}`)
        else logger.error(`profile write verification failed and rollback FAILED: ${rollback.detail}`)
        const message = error instanceof Error ? error.message : String(error)
        throw new Error(rollback.restored
          ? `${message} — the fragment was rolled back (${rollback.detail})`
          : `${message} — ROLLBACK FAILED (${rollback.detail}); restore manually from ${appended.backupPath}`)
      }
    }
    return {
      file,
      backupPath: appended.backupPath,
      approvalPath,
      bytes: appended.bytes,
      ops: 1,
      note: 'The web surface hot-reloads cordis.patch.yml edits; other surfaces restart.',
    }
  }

  /**
   * Decide whether one write may proceed and which path authorized it.
   *
   * @param kind - operation kind (for the approval reason only).
   * @param sessionId - caller-supplied session id (untrusted routing hint).
   * @returns the authorizing path.
   * @throws when no consent channel allows the write.
   */
  private async authorizeWrite(
    kind: ResolvedPatchOp['kind'] | ReturnType<typeof parseManagerOperation>['kind'],
    sessionId: string | undefined,
    reason = `append a dsh-mcp-panel operation (${kind}) to the profile patch layer`,
  ): Promise<PatchWriteResult['approvalPath']> {
    const approval = this.ctx.get('approval') as ApprovalSeamFace | undefined
    const agents = this.ctx.get('agents') as McpAgentRegistryFace | undefined
    const agent = sessionId === undefined || sessionId === '' ? undefined : agents?.get(sessionId)
    if (agent !== undefined && isAgentRunning(agent)) {
      if (approval === undefined) {
        throw new Error(
          'dsh-mcp-panel: the session has a running agent but no approval channel is composed — '
          + 'refusing the profile write (fail closed)',
        )
      }
      const outcome = await approval.request({
        agent,
        toolName: 'mcp-panel/writePatch',
        reason,
      })
      if (outcome === ALLOWED_ONCE) return 'harness-approval'
      if (outcome === 'rejected') throw new Error('dsh-mcp-panel: the profile write was rejected')
      if (outcome === 'cancelled') throw new Error('dsh-mcp-panel: approval for the profile write was cancelled')
      throw new Error('dsh-mcp-panel: no approval channel is available for the profile write')
    }
    if (!this.config.allowUnattendedWrites) {
      throw new Error(
        'dsh-mcp-panel: no running agent can approve this profile write. Settings-page writes are '
        + 'unattended and disabled by default — set config.allowUnattendedWrites: true to allow them, '
        + 'which trusts every code path that can reach this same settings page with profile-write authority. '
        + 'Alternatively copy the fragment and apply it yourself.',
      )
    }
    return 'unattended-write'
  }

  /**
   * Refuse a non-owner Remote caller. The settings page runs as the owner;
   * Liveshare viewers receive a distinct owner-only refusal even when the
   * owner grants this plugin's methods. In-process callers (commands, tools)
   * have no invocation and pass through.
   */
  private requireOwner(): void {
    if (principalOf(this.ctx.invocation) !== undefined) {
      throw new RemoteError('mcpPanel/owner-only', 'dsh-mcp-panel host management is available only to the owner', {})
    }
  }

  /** Human text for one token refusal (never echoes the token or its hash). */
  private tokenErrorMessage(reason: WriteTokenFailureReason): string {
    switch (reason) {
      case 'expired':
        return `dsh-mcp-panel: the write token expired (${Math.round(WRITE_TOKEN_TTL_MS / 60_000)} min) — preview the operation again`
      case 'mismatch':
        return 'dsh-mcp-panel: the write token does not match this operation — preview the operation again'
      default:
        return 'dsh-mcp-panel: the write token is unknown or was already used — preview the operation again'
    }
  }

  /**
   * Record one structured audit entry immediately before the fragment lands.
   * A logging failure propagates and aborts the append (fail closed).
   *
   * @param input - write facts (paths, kind, consent path, token id, session).
   */
  private auditProfileWrite(input: {
    readonly file: string
    readonly backupPath: string
    readonly op: ResolvedPatchOp['kind']
    readonly entryId: string
    readonly approvalPath: PatchWriteResult['approvalPath']
    readonly tokenId: string
    readonly sessionId: string | undefined
  }): void {
    const record: ProfileWriteAudit = {
      event: 'mcp-panel.profile-write',
      at: new Date().toISOString(),
      file: input.file,
      backupPath: input.backupPath,
      op: input.op,
      entryId: input.entryId,
      approvalPath: input.approvalPath,
      tokenId: input.tokenId,
      sessionId: input.sessionId === undefined || input.sessionId === '' ? null : input.sessionId,
    }
    this.ctx.logger('dsh-mcp-panel').info('profile write audit %o', record)
  }

  /**
   * Open the MCP config file in the platform opener. Candidates: the profile
   * patch layer (the layer the console writes) and the global layer
   * (`$DSH_HOME/cordis.patch.yml`). A layer that carries actual MCP
   * declarations wins (see {@link choosePatchFileToOpen}); when neither layer
   * exists the call fails with an actionable error instead of opening nothing.
   * Exported by `mcpPanel/openPatchFile`; the file path is host-computed and
   * never taken from the caller.
   *
   * @returns the file that was opened.
   */
  openPatchFile(): PatchOpenResult {
    this.requireOwner()
    const candidates: PatchOpenCandidate[] = []
    for (const file of [this.patchFile(), globalPatchFile()]) {
      if (file === null) continue
      const exists = existsSync(file)
      let hasMcpRows = false
      if (exists) {
        try {
          const content = readFileSync(file, 'utf8')
          hasMcpRows = content.includes('mcp-client') || content.includes('mcp-manager')
        } catch {
          hasMcpRows = false
        }
      }
      candidates.push({ file, exists, hasMcpRows })
    }
    const target = choosePatchFileToOpen(candidates)
    if (target === null) {
      throw new Error('dsh-mcp-panel: no MCP config file to open — neither the profile patch layer nor the global layer exists')
    }
    openTextFile(this.ctx, target)
    return { file: target }
  }

  /**
   * Run one `mcp__*` tool through the OFFICIAL pipeline
   * (`ctx.tools.execute`): pre-execute permission policy, approval asks,
   * guards, the tool body, and post-execute all apply exactly as for model
   * calls. Exported by `mcpPanel/callTool`; results are panel-only and never
   * enter model context.
   *
   * @param requestJson - JSON of `{ serverName, toolName, argsJson }`.
   * @param sessionId - optional current session for approval routing.
   * @returns the capped trial result.
   */
  async callTool(requestJson: string, sessionId: string | undefined): Promise<McpTrialResultWire> {
    this.requireOwner()
    if (!this.config.trialEnabled) {
      throw new Error('dsh-mcp-panel: the tool trial console is disabled (config.trialEnabled: false)')
    }
    let request: unknown
    try {
      request = JSON.parse(requestJson)
    } catch {
      throw new Error('dsh-mcp-panel: requestJson is not valid JSON')
    }
    const problem = validateTrialRequest(request)
    if (problem !== null) throw new Error(`dsh-mcp-panel: ${problem}`)
    return this.trialCaller.runTrialCall(
      this.ctx.tools,
      agentsOf(this.ctx),
      sessionId,
      request as McpTrialRequest,
      { timeoutMs: this.config.trialTimeoutMs, maxResultChars: this.config.trialMaxResultChars },
    )
  }

  /**
   * Export every configured MCP server as a versioned JSON document (backup or
   * share). A row whose config carries a `!!js` expression (not plain JSON)
   * exports as `{ config: null, reason }` — the expression is never evaluated.
   * @returns the pretty-printed JSON export.
   */
  exportConfigs(): string {
    const servers: Array<{ entryId: string; config: unknown; source?: 'loader' | 'manager'; serverName?: string }> = []
    for (const entry of this.ctx.loader.entries()) {
      if (entry.options.name !== MCP_CLIENT_MODULE) continue
      servers.push({ entryId: entry.options.id, config: entry.options.config })
    }
    for (const manager of readMcpManager(this.ctx).servers) {
      if (manager.entrySource !== 'config' || manager.entry === undefined) continue
      servers.push({
        source: 'manager',
        entryId: '',
        serverName: manager.name,
        config: manager.entry,
      })
    }
    return exportMcpConfigs(servers)
  }

  /**
   * Parse an MCP config export into per-server append-only `add` patch
   * fragments WITHOUT touching any file. The client reviews the fragments and
   * confirms a write through the existing `writePatch` gate.
   * @param json - the export JSON text (untrusted).
   * @returns `{ entryId, fragment }` per imported server, in document order.
   */
  importPreview(json: string): Array<{ entryId: string; fragment: string }> {
    const rows = parseMcpConfigsImport(json).filter(row => row.source === 'loader')
    return rows.map(({ entryId, config }) => {
      const resolution = this.resolveOp(JSON.stringify({ kind: 'add', config }))
      if (!resolution.ok) throw this.issueError(resolution)
      return { entryId, fragment: renderPatchFragment(redactPatchOp(resolution.op)) }
    })
  }

  /**
   * Parse a configuration document into manager add operations without
   * touching Settings. Each operation is ready for the normal
   * `previewManager`/`writeManager` review flow; a disabled exported entry
   * carries its `enabled: false` intent into the operation.
   *
   * @param json - the export JSON text (untrusted).
   * @returns `{ serverName, opJson }` per manager entry, in document order.
   */
  importManagerPreview(json: string): Array<{ serverName: string; opJson: string }> {
    return parseMcpConfigsImport(json)
      .filter(row => row.source === 'manager')
      .map(row => ({
        serverName: row.serverName,
        opJson: JSON.stringify({
          kind: 'add',
          config: row.config,
          ...(row.enabled === undefined ? {} : { enabled: row.enabled }),
        }),
      }))
  }

  /** Resolve one wire op against the live loader facts. */
  private resolveOp(opJson: string): McpPatchResolution {
    let op: unknown
    try {
      op = JSON.parse(opJson)
    } catch {
      throw new Error('dsh-mcp-panel: opJson is not valid JSON')
    }
    const rawFor = new Map<string, unknown>()
    const viewFor = new Map<string, ReturnType<typeof configViewOf>>()
    const existingIds = new Set<string>()
    for (const entry of this.ctx.loader.entries()) {
      if (entry.options.name !== MCP_CLIENT_MODULE) continue
      const entryId = entry.options.id
      rawFor.set(entryId, entry.options.config)
      viewFor.set(entryId, configViewOf(entry.options.config, `entry:${entryId}`))
      existingIds.add(entryId)
    }
    return resolvePatchOp(op, rawFor, viewFor, existingIds)
  }

  /** Render validation issues as one actionable error. */
  private issueError(resolution: Extract<McpPatchResolution, { ok: false }>): Error {
    return new Error(`dsh-mcp-panel: invalid patch operation — ${resolution.issues.map(issue => issue.text).join(' ')}`)
  }

  /** The loader row for one entry id, or undefined when absent or foreign. */
  private entryOf(entryId: string): { disabled: boolean; config: unknown } | undefined {
    for (const entry of this.ctx.loader.entries()) {
      if (entry.options.id !== entryId || entry.options.name !== MCP_CLIENT_MODULE) continue
      return { disabled: entry.disabled, config: entry.options.config }
    }
    return undefined
  }

  /**
   * Verify that the loader actually re-applied an appended patch operation.
   * The web profile hot-reloads `cordis.patch.yml` edits, so a valid override
   * becomes observable on the live entry within the budget; anything else
   * (a skipped patch, a row inserted by a later-composed layer such as
   * `$DSH_HOME/cordis.patch.yml`, or a name mismatch) leaves the loader
   * unchanged and must not read as success.
   *
   * @param op - the operation that was appended.
   * @param budgetMs - polling budget; the loop checks every 250 ms.
   */
  private async verifyWrite(op: ResolvedPatchOp, budgetMs = this.config.writeVerifyTimeoutMs): Promise<void> {
    const deadline = Date.now() + budgetMs
    for (;;) {
      if (this.writeVerified(op)) return
      if (Date.now() >= deadline) {
        throw new Error(
          `dsh-mcp-panel: the fragment was appended, but the loader did not apply it within ${budgetMs}ms — `
          + 'the row may live in a layer a profile patch cannot reach (e.g. inserted by $DSH_HOME/cordis.patch.yml), '
          + 'or the patch was skipped; inspect with dsh --profile web --dump-config',
        )
      }
      await new Promise(resolve => setTimeout(resolve, 250))
    }
  }

  /** Whether the loader currently reflects the intent of one applied op. */
  private writeVerified(op: ResolvedPatchOp): boolean {
    const entry = this.entryOf(op.entryId)
    switch (op.kind) {
      case 'add': return entry !== undefined
      case 'disable': return entry?.disabled === true
      case 'enable': return entry !== undefined && entry.disabled === false
      case 'edit': {
        if (entry === undefined) return false
        const current = entry.config as Record<string, unknown> | undefined
        for (const [key, value] of Object.entries(op.rowConfig)) {
          if (current === undefined || JSON.stringify(current[key]) !== JSON.stringify(value)) return false
        }
        return true
      }
    }
  }

  /** One passive-probe sweep over every configured MCP server (both transports). */
  private async runPassiveProbes(): Promise<void> {
    if (this.passiveRunning) return
    this.passiveRunning = true
    try {
      // Snapshot names cover both manager-owned entries and standalone rows;
      // removed retained records (configured: false) and registry leftovers are
      // not configured targets and are skipped.
      for (const server of this.status().servers) {
        if (server.source === 'registry' || !server.configured) continue
        let hooks: JobHooks
        try {
          hooks = this.probeJobHooks(server.serverName, this.config.probeTimeoutMs)
        } catch {
          continue
        }
        const outcome = await hooks.done
        this.probeStates.set(server.serverName, {
          state: outcome.status === 'completed' ? 'reachable' : 'unreachable',
          checkedAt: Date.now(),
        })
      }
    } finally {
      this.passiveRunning = false
    }
  }

  /**
   * Resolve one configured server's probe spec. Credentials stay inside the
   * returned value and are used for the probe only — they never reach a
   * snapshot, a log, or a display. Streamable-http rows yield their raw
   * endpoint + configured headers; stdio rows yield the launch spec
   * (`command`/`args`, explicit `env` merged after the scrub, optional
   * `cwd`) that the probe spawns.
   *
   * @param serverName - configured namespace.
   * @returns the transport-tagged probe spec, or `undefined` when the server
   *   is not a configured MCP row of either transport.
   */
  probeSpec(serverName: string): ProbeTarget | undefined {
    for (const entry of this.ctx.loader.entries()) {
      if (entry.options.name !== MCP_CLIENT_MODULE) continue
      const config = entry.options.config
      // `entry.options.id` — not `entry.id` — keeps the namespace fallback
      // identical to the snapshot's (`entry:<options.id>`); `entry.id` carries
      // enclosing group prefixes (e.g. `include:`), which would silently break
      // probe targeting for rows nested in groups.
      if (serverNameOf(config, `entry:${entry.options.id}`) !== serverName) continue
      if (typeof config !== 'object' || config === null || Array.isArray(config)) return undefined
      const row = config as Record<string, unknown>
      if (row['transport'] === 'streamable-http') {
        const url = row['url']
        if (typeof url !== 'string' || url === '') return undefined
        const headersValue = row['headers']
        const headers: Record<string, string> = {}
        if (typeof headersValue === 'object' && headersValue !== null && !Array.isArray(headersValue)) {
          for (const [name, value] of Object.entries(headersValue as Record<string, unknown>)) {
            if (typeof value === 'string') headers[name] = value
          }
        }
        return { kind: 'http', url, headers }
      }
      if (row['transport'] === 'stdio') {
        const command = row['command']
        if (typeof command !== 'string' || command === '') return undefined
        const argsValue = row['args']
        const args: string[] = []
        if (Array.isArray(argsValue)) {
          for (const value of argsValue) {
            if (typeof value !== 'string') return undefined
            args.push(value)
          }
        } else if (argsValue !== undefined) return undefined
        const envValue = row['env']
        const env: Record<string, string> = {}
        if (typeof envValue === 'object' && envValue !== null && !Array.isArray(envValue)) {
          for (const [name, value] of Object.entries(envValue as Record<string, unknown>)) {
            if (typeof value !== 'string') return undefined
            env[name] = value
          }
        } else if (envValue !== undefined) return undefined
        const cwd = row['cwd']
        if (cwd !== undefined && (typeof cwd !== 'string' || cwd === '')) return undefined
        return { kind: 'stdio', command, args, env, ...(typeof cwd === 'string' ? { cwd } : {}) }
      }
      return undefined
    }
    return undefined
  }

  /**
   * Resolve one server's raw endpoint for the streamable-http probe path.
   * Credentials stay inside this return value and are used for the request
   * only — they never reach a snapshot, a log, or a display.
   *
   * @param serverName - configured namespace.
   * @returns the raw URL + configured headers, or `undefined` when the server
   *   is not a configured streamable-http row.
   */
  rawEndpoint(serverName: string): { url: string; headers: Record<string, string> } | undefined {
    const spec = this.probeSpec(serverName)
    return spec?.kind === 'http' ? { url: spec.url, headers: { ...spec.headers } } : undefined
  }

  /** Unowned `mcp-probe` background jobs, newest first, sanitized for display. */
  private probeViews(): McpProbeView[] {
    const jobs = this.ctx.get('jobs')
    if (jobs === undefined) return []
    return jobs
      .list()
      .filter(job => job.kind === PROBE_KIND)
      .map(job => ({
        id: job.id,
        serverName: job.label.startsWith(PROBE_LABEL_PREFIX) ? job.label.slice(PROBE_LABEL_PREFIX.length) : job.label,
        // Job registries may grow lifecycle states; anything outside the
        // panel's vocabulary reads `unknown` instead of failing the codec.
        status: KNOWN_JOB_STATUSES.has(job.status) ? job.status as McpProbeView['status'] : 'unknown',
        startedAt: job.startedAt,
        finishedAt: job.finishedAt ?? null,
        detail: job.detail === undefined ? null : sanitizeText(job.detail),
      }))
      .reverse()
      .slice(0, this.config.maxProbes)
  }

  /** Absolute path of the profile patch layer the console writes, or null. */
  private patchFile(): string | null {
    const base = this.ctx.baseUrl
    if (typeof base !== 'string' || base === '') return null
    const dir = base.startsWith('file://') ? fileURLToPath(base) : base
    return join(dir, PROFILE_PATCH_FILENAME)
  }
}

/** Structural face of the manager's public `probe` operation. */
type ManagerProbeFace = (
  name: string,
  options: { signal?: AbortSignal; timeoutMs?: number; maxPages?: number; maxToolNames?: number },
) => Promise<unknown>

/** Read one plain field from an unvalidated probe payload. */
function probeField(payload: unknown, key: string): unknown {
  return typeof payload === 'object' && payload !== null && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)[key]
    : undefined
}

/** Project one manager probe result onto the panel's sanitized outcome vocabulary. */
function managerProbeOutcome(raw: unknown, timeoutMs: number): ProbeOutcome {
  const durationRaw = probeField(raw, 'durationMs')
  const durationMs = typeof durationRaw === 'number' && Number.isFinite(durationRaw) ? Math.floor(durationRaw) : 0
  let cleanup = ''
  if (probeField(raw, 'closeConfirmed') === false) cleanup = '; cleanup unconfirmed'
  const cleanupError = probeField(raw, 'cleanupError')
  if (typeof cleanupError === 'string' && cleanupError !== '') cleanup = `; cleanup error: ${sanitizeText(cleanupError)}`
  if (probeField(raw, 'ok') === true) {
    const serverInfo = probeField(raw, 'serverInfo')
    const nameRaw = probeField(serverInfo, 'name')
    const versionRaw = probeField(serverInfo, 'version')
    const name = typeof nameRaw === 'string' && nameRaw !== '' ? sanitizeText(nameRaw) : 'unnamed'
    const version = typeof versionRaw === 'string' && versionRaw !== '' ? sanitizeText(versionRaw) : 'unknown version'
    const toolNames = probeField(raw, 'toolNames')
    const count = Array.isArray(toolNames) ? toolNames.length : 0
    return { status: 'completed', detail: `MCP probe ok (server ${name} ${version}, ${count} tools) in ${durationMs}ms${cleanup}` }
  }
  const stageRaw = probeField(raw, 'stage')
  const stage = typeof stageRaw === 'string' && stageRaw !== '' ? stageRaw : 'unknown'
  const messageRaw = probeField(raw, 'message')
  const message = typeof messageRaw === 'string' && messageRaw !== '' ? sanitizeText(messageRaw) : `probe failed or timed out after ${timeoutMs}ms`
  return { status: 'failed', detail: `${message} (stage ${stage}, ${durationMs}ms)${cleanup}` }
}

/** Extract bounded, sanitized advertised tool names from a manager probe payload. */
function managerProbeToolNames(raw: unknown): readonly string[] | undefined {
  const toolNames = probeField(raw, 'toolNames')
  if (!Array.isArray(toolNames)) return undefined
  return toolNames
    .filter((entry): entry is string => typeof entry === 'string' && entry !== '')
    .map(entry => sanitizeText(entry).slice(0, 128))
    .slice(0, 256)
}

/**
 * Run one manager-owned server probe as a background job: abort cancels the
 * manager probe, and only sanitized display text settles the job.
 */
function managerProbeJob(probe: ManagerProbeFace, serverName: string, timeoutMs: number): JobHooks {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  timer.unref?.()
  const done = Promise.resolve()
    .then(() => probe(serverName, { signal: controller.signal, timeoutMs }))
    .then(result => managerProbeOutcome(result, timeoutMs))
    .catch((error: unknown): ProbeOutcome => ({ status: 'failed', detail: sanitizeError(error) }))
    .finally(() => { clearTimeout(timer) })
  return { cancel: () => { controller.abort() }, done }
}

/** Read the optional agent registry face from a context. */
function agentsOf(ctx: Context): McpAgentRegistryFace | undefined {
  const agents = ctx.get('agents')
  if (typeof agents !== 'object' || agents === null) return undefined
  return agents as McpAgentRegistryFace
}

/** Read the manager entry's durable enabled intent, defaulting to enabled. */
function enabledOf(entry: unknown): boolean {
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) return true
  const enabled = (entry as Record<string, unknown>)['enabled']
  return typeof enabled === 'boolean' ? enabled : true
}

/** Sanitize the manager's explicit-authorization result for the wire. */
function authorizationViewOf(raw: unknown): McpAuthorizationView | null {
  const view = mapManagerAuthorization(raw)
  if (view === null) return null
  return {
    ...view,
    lastError: view.lastError === null ? null : sanitizeError(view.lastError),
  }
}

export default McpPanelService
