/**
 * Pure manager-configuration operations: parse the console's manager CRUD
 * JSON, validate the official client fields, turn an editor submission into a
 * `config.servers` entry, and redact a review copy of that entry.
 *
 * The manager's `config.servers` is a complete dictionary owned by the
 * manager Loader entry. The Host writes it through Settings path operations;
 * this module never touches a file and never resolves credentials.
 *
 * @module dsh-mcp-panel/manager-config
 */

import { sanitizeUrl } from './sanitize.ts'
import {
  materializeConfig,
  mergeServerConfig,
  validateServerConfig,
  type McpServerConfigInput,
} from './patch.ts'
import type { McpServerConfigView } from './wire.ts'

/** One manager `config.servers` operation the console can render or write. */
export type McpManagerOperation =
  | { readonly kind: 'add'; readonly serverName: string; readonly config: McpServerConfigInput; readonly enabled?: boolean }
  | { readonly kind: 'edit'; readonly serverName: string; readonly config: McpServerConfigInput; readonly enabled?: boolean }
  | { readonly kind: 'remove'; readonly serverName: string }
  | { readonly kind: 'enable'; readonly serverName: string }
  | { readonly kind: 'disable'; readonly serverName: string }

/** Read one string field from an untrusted object. */
function stringField(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key]
  return typeof value === 'string' ? value : undefined
}

/**
 * Parse and validate one manager CRUD operation JSON. `add` takes the server
 * name from `config.serverName`; `edit` requires the config's server name to
 * match the addressed key (rename through the manager dictionary is refused,
 * because it would silently discard the old OAuth grant identity).
 *
 * @param opJson - untrusted JSON text.
 * @returns the validated operation.
 * @throws with a user-readable message on malformed or invalid input.
 */
export function parseManagerOperation(opJson: string): McpManagerOperation {
  let raw: unknown
  try {
    raw = JSON.parse(opJson)
  } catch {
    throw new Error('dsh-mcp-panel: manager operation is not valid JSON')
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('dsh-mcp-panel: manager operation must be a JSON object')
  }
  const record = raw as Record<string, unknown>
  const kind = record['kind']
  if (kind !== 'add' && kind !== 'edit' && kind !== 'remove' && kind !== 'enable' && kind !== 'disable') {
    throw new Error('dsh-mcp-panel: manager operation kind must be add, edit, remove, enable, or disable')
  }
  if (kind === 'add' || kind === 'edit') {
    const validated = validateServerConfig(record['config'])
    if (!validated.ok) {
      throw new Error(`dsh-mcp-panel: manager server config invalid — ${validated.issues.map(issue => issue.text).join(' ')}`)
    }
    const serverName = stringField(record, 'serverName') ?? validated.config.serverName
    if (serverName !== validated.config.serverName) {
      throw new Error('dsh-mcp-panel: serverName must match config.serverName')
    }
    if (kind === 'edit' && record['serverName'] === undefined) {
      throw new Error('dsh-mcp-panel: editing a manager server cannot rename it — remove and add it under the new name instead')
    }
    const enabled = record['enabled']
    if (enabled !== undefined && typeof enabled !== 'boolean') {
      throw new Error('dsh-mcp-panel: manager operation enabled must be a boolean')
    }
    return {
      kind,
      serverName,
      config: validated.config,
      ...(typeof enabled === 'boolean' ? { enabled } : {}),
    }
  }
  const serverName = stringField(record, 'serverName')
  if (serverName === undefined || serverName === '') {
    throw new Error('dsh-mcp-panel: manager operation requires a non-empty serverName')
  }
  return { kind, serverName }
}

/** Copy a value through JSON so a preview cannot mutate the live entry. */
function jsonClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/**
 * Convert one validated/merged client-shaped config into the flat manager
 * entry (`serverName` is the dictionary key and is deliberately omitted).
 * Loader-only fields (fail-fast, instructions budgets, expressions) never
 * cross into a manager entry.
 *
 * @param config - merged or materialized config.
 * @param enabled - durable enabled intent from the existing entry/add.
 * @returns the manager entry value ready for `servers.<name>`.
 */
export function toManagerEntry(config: Record<string, unknown>, enabled: boolean): Record<string, unknown> {
  const transport = config['transport'] === 'streamable-http' ? 'streamable-http' : 'stdio'
  const entry: Record<string, unknown> = {
    transport,
    enabled,
  }
  if (transport === 'stdio') {
    entry['command'] = typeof config['command'] === 'string' ? config['command'] : ''
    entry['args'] = Array.isArray(config['args']) ? [...config['args']] : []
    entry['env'] = jsonClone(typeof config['env'] === 'object' && config['env'] !== null && !Array.isArray(config['env'])
      ? config['env'] : {})
    entry['cwd'] = typeof config['cwd'] === 'string' ? config['cwd'] : ''
  } else {
    entry['url'] = typeof config['url'] === 'string' ? config['url'] : ''
    entry['headers'] = jsonClone(typeof config['headers'] === 'object' && config['headers'] !== null && !Array.isArray(config['headers'])
      ? config['headers'] : {})
  }
  for (const key of ['oauth', 'toolCallTimeoutMs', 'startupTimeoutMs', 'closeTimeoutMs', 'reconnect', 'toolLoading'] as const) {
    if (config[key] !== undefined) entry[key] = jsonClone(config[key])
  }
  return entry
}

/**
 * Build the entry for a manager add. The manager's flat schema accepts the
 * same client fields as a row, minus loader-only ones.
 *
 * @param config - validated input.
 * @returns the manager entry.
 */
export function managerEntryForAdd(config: McpServerConfigInput, enabled = true): Record<string, unknown> {
  return toManagerEntry(materializeConfig(config), enabled)
}

/**
 * Build the replacement entry for a manager edit, preserving secret env/
 * header values and untouched manager-only fields from the current entry.
 *
 * @param rawEntry - current manager `config.servers[name]` value.
 * @param input - validated editor submission.
 * @param view - sanitized view the editor initialized from.
 * @param enabled - current durable enabled intent.
 * @returns the manager entry to set at `servers.<name>`.
 */
export function managerEntryForEdit(
  rawEntry: unknown,
  input: McpServerConfigInput,
  view: McpServerConfigView,
  enabled: boolean,
): Record<string, unknown> {
  const rawObject = typeof rawEntry === 'object' && rawEntry !== null && !Array.isArray(rawEntry)
    ? rawEntry as Record<string, unknown>
    : {}
  const synthetic = { ...rawObject, serverName: input.serverName }
  return toManagerEntry(mergeServerConfig(synthetic, input, view), enabled)
}

/**
 * Produce a display-safe copy of one manager entry. env/header values and the
 * URL are always masked in previews; the editor already saw only secret keys.
 *
 * @param entry - actual manager entry that would be written.
 * @returns a JSON-safe review copy with no env/header values.
 */
export function redactManagerEntry(entry: Record<string, unknown>): Record<string, unknown> {
  const copy = jsonClone(entry)
  if (typeof copy['env'] === 'object' && copy['env'] !== null && !Array.isArray(copy['env'])) {
    const env = copy['env'] as Record<string, unknown>
    copy['env'] = Object.fromEntries(Object.keys(env).map(key => [key, '***']))
  }
  if (typeof copy['headers'] === 'object' && copy['headers'] !== null && !Array.isArray(copy['headers'])) {
    const headers = copy['headers'] as Record<string, unknown>
    copy['headers'] = Object.fromEntries(Object.keys(headers).map(key => [key, '***']))
  }
  if (typeof copy['url'] === 'string') copy['url'] = sanitizeUrl(copy['url'])
  return copy
}
