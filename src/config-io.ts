/**
 * MCP server config import/export: a versioned JSON document that round-trips
 * the console's server rows into a shareable/backup file, and parses an import
 * back into validated editor inputs (each ready to render as an append-only
 * `add` patch). Import/export never fabricates a row and never evaluates a
 * `!!js` expression — non-plain-JSON config is exported as `null` with a
 * reason instead of being silently corrupted.
 *
 * @module dsh-mcp-panel/config-io
 */

import { defaultEntryId, validateServerConfig, type McpServerConfigInput } from './patch.ts'
import { REDACTED, sanitizeUrl } from './sanitize.ts'

/** Discriminator of the MCP config export document (version 1). */
export const MCP_CONFIG_EXPORT_SCHEMA = 'dsh-mcp-panel/mcp-config@v1' as const

/** One exported server row. */
export interface McpConfigExportRow {
  /** Loader entry id (the patch row id), absent for manager entries. */
  entryId?: string
  /** Manager key, present for manager entries. */
  serverName?: string
  /** Which control plane owns this server. Defaults to `loader` for v1 rows. */
  source?: 'loader' | 'manager'
  /** Raw config, or null when the row was not plain JSON (`!!js` present). */
  config: Record<string, unknown> | null
  /** Present only when `config` is null. */
  reason?: string
}

/** One parsed import row: an entry id plus a validated config input. */
export interface McpConfigImportRow {
  /** Which control plane should receive the imported server. */
  source: 'loader' | 'manager'
  /** Loader entry id (imported, or the default from the serverName); empty for manager rows. */
  entryId: string
  /** Server namespace; for manager rows this is the dictionary key. */
  serverName: string
  /** Manager entry enabled intent, when exported. */
  enabled?: boolean
  /** Validated editor config ready for an `add` patch. */
  config: McpServerConfigInput
}

/** Whether one serialized loader config is plain JSON (no `!!js` nodes). */
function isPlainJson(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value !== 'object') return true
  if (Array.isArray(value)) return value.every(isPlainJson)
  const record = value as Record<string, unknown>
  if ('__jsExpr' in record) return false
  return Object.values(record).every(isPlainJson)
}

/**
 * Export the console's MCP server rows as a versioned JSON document. Rows
 * whose config carries a `!!js` expression (not plain JSON) export as
 * `{ config: null, reason }` — the expression is never evaluated or emitted.
 * @param servers - `{ entryId, config }` per mcp-client loader row.
 * @returns the pretty-printed JSON export.
 */
export function exportMcpConfigs(servers: ReadonlyArray<{
  entryId: string
  config: unknown
  source?: 'loader' | 'manager'
  serverName?: string
}>): string {
  const SECRET_VALUE_RE =
    /(?:\bsk-(?:live-|proj-|ant-)?[A-Za-z0-9_-]{12,}\b|\bgh[pousr]_[A-Za-z0-9_]{10,}\b|\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{10,}\b|^[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@)/i
  const SECRET_FLAG_RE = /^--?(?:token|api[-_]?key|key|secret|password|passwd|pwd|auth|bearer|credential|client[-_]?secret)$/i
  const SECRET_ARG_KV_RE = /^(--?[a-z0-9_-]*(?:token|key|secret|password|passwd|auth|bearer|credential)[a-z0-9_-]*=)(.+)$/i

  const sanitizeArgValue = (arg: string): string => {
    if (ENV_PLACEHOLDER_RE.test(arg.trim())) return arg
    const kv = SECRET_ARG_KV_RE.exec(arg)
    if (kv?.[1] && kv[2]) {
      return ENV_PLACEHOLDER_RE.test(kv[2].trim()) ? arg : `${kv[1]}${REDACTED}`
    }
    if (/^[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@/i.test(arg)) {
      return sanitizeUrl(arg)
    }
    if (SECRET_VALUE_RE.test(arg)) {
      return REDACTED
    }
    return arg
  }

  const sanitizeExportConfig = (raw: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = { ...raw }
    if (typeof out['url'] === 'string' && out['url'].trim() !== '') {
      out['url'] = sanitizeUrl(out['url'])
    }
    if (out['headers'] !== undefined && typeof out['headers'] === 'object' && out['headers'] !== null && !Array.isArray(out['headers'])) {
      const cleanHeaders: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(out['headers'] as Record<string, unknown>)) {
        cleanHeaders[k] = typeof v === 'string' && ENV_PLACEHOLDER_RE.test(v.trim()) ? v : REDACTED
      }
      out['headers'] = cleanHeaders
    }
    if (out['env'] !== undefined && typeof out['env'] === 'object' && out['env'] !== null && !Array.isArray(out['env'])) {
      const cleanEnv: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(out['env'] as Record<string, unknown>)) {
        const isSecretVal = typeof v === 'string' && v.trim() !== '' && !ENV_PLACEHOLDER_RE.test(v.trim())
          && (SECRET_ENV_KEY_RE.test(k) || SECRET_VALUE_RE.test(v))
        cleanEnv[k] = isSecretVal ? REDACTED : v
      }
      out['env'] = cleanEnv
    }
    if (Array.isArray(out['args'])) {
      const cleanArgs: unknown[] = []
      let redactNext = false
      for (const item of out['args']) {
        if (typeof item !== 'string') {
          cleanArgs.push(item)
          redactNext = false
          continue
        }
        if (redactNext) {
          cleanArgs.push(ENV_PLACEHOLDER_RE.test(item.trim()) ? item : REDACTED)
          redactNext = false
          continue
        }
        if (SECRET_FLAG_RE.test(item)) {
          cleanArgs.push(item)
          redactNext = true
          continue
        }
        cleanArgs.push(sanitizeArgValue(item))
      }
      out['args'] = cleanArgs
    }
    return out
  }
  const rows: McpConfigExportRow[] = servers.map(({ entryId, config, source, serverName }) => {
    if (!isPlainJson(config) || typeof config !== 'object' || config === null || Array.isArray(config)) {
      return {
        ...source === 'manager'
          ? { source, ...(serverName === undefined ? {} : { serverName }) }
          : { entryId },
        config: null,
        reason: 'config carries a !!js expression or is not a plain object; re-create it in the editor',
      }
    }
    return {
      ...source === 'manager'
        ? { source, ...(serverName === undefined ? {} : { serverName }) }
        : { entryId },
      config: sanitizeExportConfig(config as Record<string, unknown>),
    }
  })
  return `${JSON.stringify({ schema: MCP_CONFIG_EXPORT_SCHEMA, servers: rows }, null, 2)}\n`
}

/**
 * Parse an MCP config export back into validated editor inputs. Every server's
 * `config` is validated against the official client face; the first invalid
 * entry fails the whole import with the offending field named (nothing is
 * silently skipped). `entryId` defaults to `mcp-<serverName>` when absent.
 * @param text - the export JSON text (untrusted).
 * @returns the import rows in document order.
 * @throws on malformed JSON, a missing `servers` array, or an invalid entry.
 */
export function parseMcpConfigsImport(text: string): McpConfigImportRow[] {
  let document: unknown
  try {
    document = JSON.parse(text)
  } catch {
    throw new Error('dsh-mcp-panel: import text is not valid JSON')
  }
  if (typeof document !== 'object' || document === null || Array.isArray(document)) {
    throw new Error('dsh-mcp-panel: import must be a JSON object')
  }
  const servers = (document as Record<string, unknown>)['servers']
  if (!Array.isArray(servers) || servers.length === 0) {
    throw new Error('dsh-mcp-panel: import must carry a non-empty "servers" array')
  }
  const out: McpConfigImportRow[] = []
  for (let index = 0; index < servers.length; index += 1) {
    const entry = servers[index]
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw new Error(`dsh-mcp-panel: import servers[${index}] must be an object`)
    }
    const record = entry as Record<string, unknown>
    const source = record['source'] === 'manager' ? 'manager' : 'loader'
    const config = record['config']
    if (config === null) {
      throw new Error(`dsh-mcp-panel: import servers[${index}] has no config (exported as null)`)
    }
    const serverName = source === 'manager' ? record['serverName'] : undefined
    if (source === 'manager' && (typeof serverName !== 'string' || serverName === '')) {
      throw new Error(`dsh-mcp-panel: import servers[${index}] manager entry needs a serverName`)
    }
    const rawRecord = typeof config === 'object' && config !== null && !Array.isArray(config)
      ? config as Record<string, unknown>
      : {}
    const enabled = source === 'manager' && typeof rawRecord['enabled'] === 'boolean' ? rawRecord['enabled'] : undefined
    const clientConfig = { ...rawRecord }
    delete clientConfig['enabled']
    const validated = validateServerConfig(source === 'manager'
      ? { ...clientConfig, serverName }
      : config)
    if (!validated.ok) {
      throw new Error(`dsh-mcp-panel: import servers[${index}] invalid — ${validated.issues.map(issue => issue.text).join(' ')}`)
    }
    if (source === 'manager') {
      out.push({
        source,
        entryId: '',
        serverName: serverName as string,
        config: validated.config,
        ...enabled === undefined ? {} : { enabled },
      })
    } else {
      const entryId = typeof record['entryId'] === 'string' && record['entryId'] !== ''
        ? record['entryId']
        : defaultEntryId(validated.config.serverName)
      out.push({ source, entryId, serverName: validated.config.serverName, config: validated.config })
    }
  }
  return out
}

/** Secret-shaped environment variable names stripped during pre-import dry-run. */
const SECRET_ENV_KEY_RE = /(?:token|secret|password|passwd|pwd|api[_-]?key|apikey|auth|private[_-]?key|credential|bearer)/iu

/** Environment variable placeholder pattern (`${VAR}` or `$VAR`) that is safe to preserve. */
const ENV_PLACEHOLDER_RE = /^\$\{?[A-Za-z_][A-Za-z0-9_]*\}?$/u

/** One stripped secret entry reported by {@link dryRunMcpConfigsImport}. */
export interface StrippedImportSecret {
  readonly serverName: string
  readonly field: 'env' | 'headers'
  readonly key: string
}

/** Result of a non-mutating pre-import dry-run with plaintext secrets stripped. */
export interface McpConfigImportDryRun {
  /** Validated rows with plaintext env/header secrets removed (safe for preview or staging). */
  readonly rows: McpConfigImportRow[]
  /** Plaintext secret keys that were stripped so they never enter profile patches verbatim. */
  readonly strippedSecrets: StrippedImportSecret[]
  /** Servers using deprecated HTTP+SSE transports that should migrate to Streamable HTTP. */
  readonly deprecatedTransports: Array<{ readonly serverName: string; readonly transport: string }>
  /** Reminder that profile writes stay disabled by default (`writeEnabled: false`). */
  readonly writeEnabledByDefault: false
}

/**
 * Dry-run an MCP config import: validate every row, strip plaintext `env`
 * secrets and `headers` (preserving `${VAR}` placeholders), and flag any
 * deprecated SSE transport without mutating any profile file.
 *
 * @param text - untrusted import JSON text.
 * @returns sanitized rows and audit findings.
 */
export function dryRunMcpConfigsImport(text: string): McpConfigImportDryRun {
  const parsed = parseMcpConfigsImport(text)
  const strippedSecrets: StrippedImportSecret[] = []
  const deprecatedTransports: Array<{ readonly serverName: string; readonly transport: string }> = []

  const rows = parsed.map((row) => {
    const config = { ...row.config } as McpServerConfigInput & {
      env?: Record<string, string>
      headers?: Record<string, string>
      transport?: string
    }
    if (typeof config.url === 'string' && config.url.trim() !== '') {
      config.url = sanitizeUrl(config.url)
    }
    if (typeof config.transport === 'string') {
      const normalized = config.transport.trim().toLowerCase()
      if (normalized === 'sse' || normalized === 'http+sse') {
        deprecatedTransports.push({ serverName: row.serverName, transport: config.transport })
      }
    }
    if (config.env !== undefined && typeof config.env === 'object' && config.env !== null) {
      const cleanEnv: Record<string, string> = {}
      for (const [key, value] of Object.entries(config.env)) {
        const trimmed = typeof value === 'string' ? value.trim() : ''
        if (SECRET_ENV_KEY_RE.test(key) && trimmed !== '' && !ENV_PLACEHOLDER_RE.test(trimmed)) {
          strippedSecrets.push({ serverName: row.serverName, field: 'env', key })
          continue
        }
        cleanEnv[key] = value
      }
      config.env = cleanEnv
    }
    if (config.headers !== undefined && typeof config.headers === 'object' && config.headers !== null) {
      const cleanHeaders: Record<string, string> = {}
      for (const [key, value] of Object.entries(config.headers)) {
        const trimmed = typeof value === 'string' ? value.trim() : ''
        if (trimmed !== '' && !ENV_PLACEHOLDER_RE.test(trimmed)) {
          strippedSecrets.push({ serverName: row.serverName, field: 'headers', key })
          continue
        }
        cleanHeaders[key] = value
      }
      config.headers = cleanHeaders
    }
    return { ...row, config: config as McpServerConfigInput }
  })

  return {
    rows,
    strippedSecrets,
    deprecatedTransports,
    writeEnabledByDefault: false,
  }
}
