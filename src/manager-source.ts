/**
 * Feature-detected read face of the official `@deepseek-ai/dsh-mcp-manager`
 * service (`ctx.mcpManager`) plus its Loader-row fallback.
 *
 * Profiles built from `@deepseek-ai/dsh-web-app` (and the SDK app) mount the
 * manager and declare MCP servers under its `config.servers` dictionary or as
 * `@deepseek-ai/dsh-mcp-manager/server` rows. Those servers are NOT
 * `@deepseek-ai/dsh-mcp-client` Loader rows, so a panel that only scans client
 * rows renders an empty shell on the standard profile. This module is the
 * primary data source: it lists managed servers (name, status, config entry)
 * and the aggregation layer falls back to plain client rows for hosts and
 * profiles that keep the pre-manager composition.
 *
 * Everything here is read defensively and feature-detected: the manager types
 * are not a dependency (older hosts do not ship the package), values are raw
 * runtime data, and one malformed entry must never take the panel down. Raw
 * entries may carry secrets and stay host-side; the aggregation layer
 * sanitizes every field that crosses the wire.
 *
 * @module dsh-mcp-panel/manager-source
 */

import type { Context } from '@deepseek-ai/cordis'
import type {
  McpAuthorizationView,
  McpConnectionFailure,
  McpConnectionPhase,
  McpConnectionWaitReason,
} from './wire.ts'

/** Exact Loader module name of the official MCP server manager. */
export const MCP_MANAGER_MODULE = '@deepseek-ai/dsh-mcp-manager'

/** Exact Loader module name of one manager-declared server row. */
export const MCP_MANAGER_SERVER_MODULE = '@deepseek-ai/dsh-mcp-manager/server'

/** Which declaration supplied one manager server's config entry. */
export type McpManagerEntrySource = 'config' | 'server-row' | 'registered'

/** Manager status projected onto the panel's honest status vocabulary. */
export interface McpManagerStatusFacts {
  /** Connection phase in the panel vocabulary. */
  readonly phase: McpConnectionPhase
  /** Consecutive failed attempts in the current outage (`-1` = unknown). */
  readonly attempt: number
  /** Attempt budget per outage (`-1` = unknown). */
  readonly maxAttempts: number
  /** Backoff delay while reconnecting; null otherwise or unknown. */
  readonly delayMs: number | null
  /** Terminal failure reason, or null when the state is not a terminal failure. */
  readonly failure: McpConnectionFailure | null
  /** Why an OAuth entry waits for explicit authorization, or null. */
  readonly waitingReason: McpConnectionWaitReason | null
  /** Manager/client diagnostic text (unsanitized; display layers sanitize). */
  readonly lastError: string | null
  /** Epoch ms of the last successful connect; null when unknown. */
  readonly connectedAt: number | null
  /** Tools reported by the manager's connected status; null when unknown. */
  readonly toolCount: number | null
  /** Manager-owned mount/cleanup failure (rendered as a failed Cordis fiber). */
  readonly mountFailed: boolean
  /** Durable enabled intent; null when the manager lists a registration only. */
  readonly enabled: boolean | null
}

/** One manager-owned server read from the manager service or its Loader rows. */
export interface McpManagerServerRow {
  /** Server name (also the tool namespace). */
  readonly name: string
  /** False for a retained runtime record of a removed entry. */
  readonly configured: boolean
  /** Which declaration supplied {@link entry}. */
  readonly entrySource: McpManagerEntrySource
  /** Raw resolved entry (host-side only; never copied to the wire). */
  readonly entry: unknown
  /** Current manager status facts; null when the manager reports none. */
  readonly status: McpManagerStatusFacts | null
  /** Current explicit OAuth authorization attempt, when the manager reports one. */
  readonly authorization: McpAuthorizationView | null
}

/** How this process reached manager-owned servers. */
export type McpManagerMode = 'service' | 'loader' | 'absent'

/** One complete manager read. */
export interface McpManagerRead {
  /** Which channel supplied the rows. */
  readonly mode: McpManagerMode
  /** Whether at least one channel could enumerate servers. */
  readonly readable: boolean
  /** Manager-owned server rows, sorted by name. */
  readonly servers: readonly McpManagerServerRow[]
}

/** The read result for a host/profile without any MCP manager. */
export const NO_MANAGER: McpManagerRead = Object.freeze({ mode: 'absent', readable: false, servers: [] })

/** Structural face of one Loader entry (the stable Entry surface). */
interface LoaderEntryFace {
  readonly disabled: boolean
  readonly options: {
    readonly id: string
    readonly name: string
    readonly config?: unknown
  }
}

/** Structural face of the manager service; every member is feature-detected. */
interface ManagerServiceFace {
  list?: () => unknown
  config?: { servers?: unknown }
  probe?: unknown
  restart?: unknown
  startAuthorization?: unknown
  cancelAuthorization?: unknown
  signOut?: unknown
}

/** One manager-name namespace declaration from the Loader, used for Settings writes. */
export interface McpManagerEntryInfo {
  /** Settings namespace / Loader row id of the manager entry. */
  readonly entryId: string
  /** Whether the manager row itself is switched off. */
  readonly disabled: boolean
  /** Raw manager entry config as composed by the Loader. */
  readonly config: unknown
}

/** Read one plain object field without trusting the value's type. */
function field(value: unknown, key: string): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  return (value as Record<string, unknown>)[key]
}

/** Whether a value is a plain (non-array, non-null) object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Read a finite integer field; anything else is unknown. */
function intField(value: unknown, key: string): number | null {
  const raw = field(value, key)
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.floor(raw) : null
}

/** Read a non-empty string field; anything else is unknown. */
function textField(value: unknown, key: string): string | null {
  const raw = field(value, key)
  return typeof raw === 'string' && raw !== '' ? raw : null
}

/**
 * Resolve one service by name without assuming the host line declares it on
 * the context type: older hosts have no `mcpManager` at all, and the panel
 * must not hard-depend on the manager package's declarations.
 */
function serviceOf(ctx: Context, name: string): unknown {
  try {
    const lookup = (ctx as unknown as { get?: (key: string) => unknown }).get
    return typeof lookup === 'function' ? lookup.call(ctx, name) : undefined
  } catch {
    return undefined
  }
}

/** Read the durable `enabled` intent of one raw manager entry. */
function entryEnabled(entry: unknown): boolean | null {
  const raw = field(entry, 'enabled')
  return typeof raw === 'boolean' ? raw : null
}

/** Assemble one status-facts value with the panel's honest unknown defaults. */
function factsOf(overrides: Partial<McpManagerStatusFacts> & Pick<McpManagerStatusFacts, 'phase'>): McpManagerStatusFacts {
  return {
    attempt: -1,
    maxAttempts: -1,
    delayMs: null,
    failure: null,
    waitingReason: null,
    lastError: null,
    connectedAt: null,
    toolCount: null,
    mountFailed: false,
    enabled: null,
    ...overrides,
  }
}

/**
 * Map one raw manager status onto the panel vocabulary. Manager states the
 * panel cannot represent degrade to `unknown` rather than inventing a state;
 * `failed` reasons split into a connection-terminal state (`exhausted`) and
 * manager-owned mount/cleanup failures (rendered as a failed Cordis fiber).
 *
 * @param raw - unvalidated response of `list()`.
 * @param now - epoch ms used to derive the remaining backoff delay.
 * @param entry - the server's raw config entry (enabled intent), or undefined.
 * @returns the projected facts, or null when the payload is not status-shaped.
 */
export function mapManagerStatus(raw: unknown, now: number, entry: unknown): McpManagerStatusFacts | null {
  const state = textField(raw, 'state')
  if (state === null) return null
  const enabled = entryEnabled(entry)
  switch (state) {
    case 'connected':
      return factsOf({
        phase: 'connected',
        attempt: 0,
        connectedAt: intField(raw, 'connectedAt'),
        toolCount: intField(raw, 'toolCount'),
        enabled: enabled ?? true,
      })
    case 'connecting':
      return factsOf({ phase: 'connecting', attempt: intField(raw, 'attempt') ?? -1, enabled: enabled ?? true })
    case 'reconnecting': {
      const nextRetryAtMs = intField(raw, 'nextRetryAtMs')
      return factsOf({
        phase: 'waiting',
        attempt: intField(raw, 'attempt') ?? -1,
        maxAttempts: intField(raw, 'maxAttempts') ?? -1,
        delayMs: nextRetryAtMs === null ? null : Math.max(0, nextRetryAtMs - now),
        lastError: textField(raw, 'lastError'),
        enabled: enabled ?? true,
      })
    }
    case 'disabled':
      return factsOf({ phase: 'disabled', enabled: false })
    case 'closed':
      return factsOf({ phase: 'disposed', enabled })
    case 'waiting-credentials':
      return factsOf({ phase: 'waiting-credentials', lastError: textField(raw, 'lastError'), enabled: enabled ?? true })
    case 'waiting-authorization':
      return factsOf({
        phase: 'waiting-authorization',
        waitingReason: waitReasonOf(raw),
        lastError: textField(raw, 'lastError'),
        enabled: enabled ?? true,
      })
    case 'failed': {
      const reason = textField(raw, 'reason')
      if (reason === 'load' || reason === 'cleanup') {
        const result = field(raw, 'result')
        const detail = reason === 'load'
          ? textField(raw, 'lastError')
          : textField(result, 'cleanupError')
            ?? (field(result, 'closeConfirmed') === false ? 'transport closure was not confirmed' : 'cleanup did not complete')
        return factsOf({
          phase: 'failed',
          failure: reason,
          mountFailed: true,
          lastError: detail,
          enabled: enabled ?? true,
        })
      }
      const lastError = textField(raw, 'lastError')
        ?? (reason === 'unclosed-generation'
          ? 'transport closure or local cleanup was not confirmed'
          : reason === 'reconnect-disabled' ? 'connection lost with reconnect disabled' : null)
      if (reason === 'gave-up') {
        return factsOf({ phase: 'exhausted', failure: 'gave-up', lastError, enabled: enabled ?? true })
      }
      if (reason === 'reconnect-disabled' || reason === 'unclosed-generation') {
        return factsOf({ phase: 'failed', failure: reason, lastError, enabled: enabled ?? true })
      }
      return factsOf({ phase: 'failed', lastError, enabled: enabled ?? true })
    }
    default:
      return factsOf({ phase: 'unknown', enabled })
  }
}

/** Known explicit-authorization phases exposed by the manager list view. */
const AUTH_PHASES: ReadonlySet<string> = new Set([
  'starting', 'waiting-browser', 'exchanging', 'committing', 'authorized', 'cancelled', 'failed',
])

/**
 * Project one manager `authorization` value onto the panel vocabulary. A
 * malformed value is omitted rather than allowed to poison the strict wire
 * codec; the authorization attempt is optional and temporary.
 *
 * @param raw - unvalidated `authorization` field from a manager list view.
 * @returns the sanitized-shape attempt, or null.
 */
export function mapManagerAuthorization(raw: unknown): McpAuthorizationView | null {
  if (!isRecord(raw)) return null
  const id = textField(raw, 'id')
  const phase = textField(raw, 'phase')
  if (id === null || phase === null || !AUTH_PHASES.has(phase)) return null
  return {
    id,
    phase: phase as McpAuthorizationView['phase'],
    authorizationUrl: textField(raw, 'authorizationUrl'),
    lastError: textField(raw, 'lastError'),
  }
}

/** Map the official OAuth wait reason, or null when absent/unknown. */
function waitReasonOf(raw: unknown): McpConnectionWaitReason | null {
  const reason = textField(raw, 'reason')
  return reason === 'missing' || reason === 'expired' || reason === 'binding'
    || reason === 'rejected' || reason === 'scope'
    ? reason
    : null
}

/** Read the configured `servers` dictionary of a manager-shaped config. */
function serversDictionary(config: unknown): Record<string, unknown> | undefined {
  const raw = field(config, 'servers')
  // `!!js` expression nodes are never evaluated: the dictionary cannot be read.
  if (isRecord(raw) && !('__jsExpr' in raw)) return raw
  if (raw === undefined || raw === null) return {}
  return undefined
}

/** Read every Loader entry the manager scan cares about, tolerating any loader shape. */
function loaderEntries(ctx: Context): readonly LoaderEntryFace[] {
  try {
    const loader = serviceOf(ctx, 'loader') as { entries?: () => Iterable<unknown> } | undefined
    if (loader === undefined || typeof loader.entries !== 'function') return []
    const entries: LoaderEntryFace[] = []
    for (const raw of loader.entries()) {
      if (!isRecord(raw)) continue
      const options = field(raw, 'options')
      if (!isRecord(options)) continue
      const name = field(options, 'name')
      if (typeof name !== 'string') continue
      entries.push({
        disabled: field(raw, 'disabled') === true,
        options: {
          id: typeof options['id'] === 'string' ? options['id'] : '',
          name,
          ...options['config'] === undefined ? {} : { config: options['config'] },
        },
      })
    }
    return entries
  } catch {
    return []
  }
}

/** One pending manager server row before the service/loader reads merge. */
interface PendingRow {
  name: string
  configured: boolean
  entrySource: McpManagerEntrySource
  entry: unknown
  status: McpManagerStatusFacts | null
  authorization: McpAuthorizationView | null
}

/** Build rows from the manager service: configured entries, then listed registrations. */
function readServiceRows(
  service: unknown,
  loaderServerRows: readonly PendingRow[],
  now: number,
): { readable: boolean; rows: PendingRow[] } {
  const seam = service as ManagerServiceFace
  const byName = new Map<string, PendingRow>()
  let readable = false
  const servers = seam.config?.servers
  const volatile = servers !== undefined && typeof servers === 'object' && servers !== null
    ? (servers as { get?: unknown }).get
    : undefined
  let dictionary: Record<string, unknown> | undefined
  try {
    const raw = typeof volatile === 'function'
      ? (volatile as () => unknown).call(servers)
      : servers
    dictionary = serversDictionary({ servers: raw })
    if (dictionary !== undefined) readable = true
  } catch {
    dictionary = undefined
  }
  if (dictionary !== undefined) {
    for (const [name, entry] of Object.entries(dictionary)) {
      byName.set(name, { name, configured: true, entrySource: 'config', entry, status: null, authorization: null })
    }
  }
  try {
    const raw = typeof seam.list === 'function' ? seam.list() : undefined
    if (Array.isArray(raw)) {
      readable = true
      for (const view of raw) {
        const name = field(view, 'name')
        if (typeof name !== 'string' || name === '') continue
        const existing = byName.get(name)
        byName.set(name, {
          name,
          configured: field(view, 'configured') !== false,
          entrySource: existing?.entrySource ?? 'registered',
          entry: existing?.entry,
          status: mapManagerStatus(field(view, 'status'), now, existing?.entry),
          authorization: mapManagerAuthorization(field(view, 'authorization')),
        })
      }
    }
  } catch {
    // `list()` refused: keep the configured-entry rows read above.
  }
  // `@deepseek-ai/dsh-mcp-manager/server` rows declare registered servers: use
  // their row config when the service does not expose the entry itself.
  for (const row of loaderServerRows) {
    const existing = byName.get(row.name)
    if (existing === undefined) {
      byName.set(row.name, { ...row })
    } else if (existing.entry === undefined) {
      byName.set(row.name, { ...existing, entry: row.entry, entrySource: 'server-row' })
    }
  }
  return { readable, rows: [...byName.values()] }
}

/** Read manager servers from Loader rows only (host without the manager service). */
function readLoaderRows(
  managerRows: readonly PendingRow[],
  serverRows: readonly PendingRow[],
): PendingRow[] {
  const byName = new Map<string, PendingRow>()
  for (const row of managerRows) byName.set(row.name, row)
  for (const row of serverRows) {
    if (!byName.has(row.name)) byName.set(row.name, row)
  }
  return [...byName.values()]
}

/**
 * Read the MCP manager's server fleet. Prefers the live service; when the
 * service is not composed (older host line, or the manager row failed to
 * mount) the manager and server Loader rows are parsed instead, so a profile
 * that declares servers but cannot mount the service is still reported
 * honestly instead of reading as "nothing configured".
 *
 * @param ctx - host context carrying the optional manager service and loader.
 * @returns mode, readability, and the sorted server rows.
 */
export function readMcpManager(ctx: Context): McpManagerRead {
  const now = Date.now()
  const entries = loaderEntries(ctx)
  const managerRowEntries: PendingRow[] = []
  const serverRowEntries: PendingRow[] = []
  let managerRowSeen = false
  let managerDictionaryReadable = false
  for (const entry of entries) {
    if (entry.options.name === MCP_MANAGER_MODULE) {
      managerRowSeen = true
      const dictionary = serversDictionary(entry.options.config)
      if (dictionary === undefined) continue
      managerDictionaryReadable = true
      for (const [name, value] of Object.entries(dictionary)) {
        managerRowEntries.push({
          name,
          configured: true,
          entrySource: 'config',
          entry: value,
          // A disabled manager row unmounts its whole fleet: that is a real
          // "disposed" fact, not a guess.
          status: entry.disabled ? factsOf({ phase: 'disposed', enabled: false }) : null,
          authorization: null,
        })
      }
    } else if (entry.options.name === MCP_MANAGER_SERVER_MODULE) {
      const config = entry.options.config
      const name = textField(config, 'serverName')
      if (name === null) continue
      serverRowEntries.push({
        name,
        configured: true,
        entrySource: 'server-row',
        entry: entry.disabled && isRecord(config) ? { ...config, enabled: false } : config,
        status: entry.disabled ? factsOf({ phase: 'disposed', enabled: false }) : null,
        authorization: null,
      })
    }
  }
  const service = serviceOf(ctx, 'mcpManager')
  if (service !== null && (typeof service === 'object' || typeof service === 'function')) {
    const read = readServiceRows(service, serverRowEntries, now)
    const readable = read.readable || managerDictionaryReadable || serverRowEntries.length > 0
    return { mode: 'service', readable, servers: sortRows(read.rows) }
  }
  const present = managerRowSeen || serverRowEntries.length > 0
  if (!present) return NO_MANAGER
  const readable = managerDictionaryReadable || serverRowEntries.length > 0
  return { mode: 'loader', readable, servers: sortRows(readLoaderRows(managerRowEntries, serverRowEntries)) }
}

/**
 * Locate the manager row that owns the `config.servers` dictionary.
 * Settings exposes that row under its Loader id, which is also the settings
 * namespace a manager write needs; rows can be disabled and absent from the
 * live service, so the Loader remains the source for the namespace identity.
 *
 * @param ctx - host context carrying the Loader.
 * @returns the manager row info, or undefined when no manager row is composed.
 */
export function managerEntryOf(ctx: Context): McpManagerEntryInfo | undefined {
  for (const entry of loaderEntries(ctx)) {
    if (entry.options.name !== MCP_MANAGER_MODULE) continue
    return { entryId: entry.options.id, disabled: entry.disabled, config: entry.options.config }
  }
  return undefined
}

/** Sort rows by server name for deterministic snapshots. */
function sortRows(rows: readonly PendingRow[]): McpManagerServerRow[] {
  return [...rows]
    .filter(row => row.name !== '')
    .sort((left, right) => left.name < right.name ? -1 : 1)
    .map(({ name, configured, entrySource, entry, status, authorization }) => ({ name, configured, entrySource, entry, status, authorization }))
}

/**
 * The manager's public `probe` action for one server, or undefined when the
 * service is absent or does not expose the operation.
 *
 * @param ctx - host context.
 * @returns a structural probe function, or undefined.
 */
export function managerProbeOf(
  ctx: Context,
): ((name: string, options: { signal?: AbortSignal; timeoutMs?: number; maxPages?: number; maxToolNames?: number }) => Promise<unknown>) | undefined {
  const service = serviceOf(ctx, 'mcpManager')
  if (service === null || (typeof service !== 'object' && typeof service !== 'function')) return undefined
  const probe = (service as ManagerServiceFace).probe
  if (typeof probe !== 'function') return undefined
  return (name, options) => (probe as (
    name: string,
    options: { signal?: AbortSignal; timeoutMs?: number; maxPages?: number; maxToolNames?: number },
  ) => Promise<unknown>).call(service, name, options)
}

/**
 * The manager's public `restart` operation for one server, or undefined when
 * the service is absent or does not expose it.
 *
 * @param ctx - host context.
 * @returns the restart function, or undefined.
 */
export function managerRestartOf(ctx: Context): ((name: string) => Promise<void>) | undefined {
  const service = serviceOf(ctx, 'mcpManager')
  if (service === null || (typeof service !== 'object' && typeof service !== 'function')) return undefined
  const restart = (service as ManagerServiceFace).restart
  if (typeof restart !== 'function') return undefined
  return (name) => (restart as (name: string) => Promise<void>).call(service, name)
}

/** Manager-owned explicit OAuth operations, feature-detected. */
export interface ManagerAuthorizationFace {
  /** Start explicit authorization for one configured/registered OAuth entry. */
  readonly start: (name: string) => Promise<unknown>
  /** Cancel one selected authorization attempt. */
  readonly cancel: (name: string, attemptId: string) => Promise<void>
  /** Drain authorization and delete the local grant; client registration remains. */
  readonly signOut: (name: string) => Promise<void>
}

/**
 * The manager's Host-only OAuth operations. The browser never names an
 * arbitrary server directly to the manager; this panel currently exposes them
 * behind its own owner-only Remote surface.
 *
 * @param ctx - host context.
 * @returns the operations, or undefined when the manager lacks them.
 */
export function managerAuthorizationOf(ctx: Context): ManagerAuthorizationFace | undefined {
  const service = serviceOf(ctx, 'mcpManager')
  if (service === null || (typeof service !== 'object' && typeof service !== 'function')) return undefined
  const face = service as ManagerServiceFace
  if (typeof face.startAuthorization !== 'function'
    || typeof face.cancelAuthorization !== 'function'
    || typeof face.signOut !== 'function') return undefined
  return {
    start: (name) => (face.startAuthorization as (name: string) => Promise<unknown>).call(service, name),
    cancel: (name, attemptId) => (face.cancelAuthorization as (name: string, attemptId: string) => Promise<void>).call(service, name, attemptId),
    signOut: (name) => (face.signOut as (name: string) => Promise<void>).call(service, name),
  }
}
