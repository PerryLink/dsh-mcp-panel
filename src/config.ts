/**
 * Plugin configuration and its explicit resolve step. `resolveConfig` re-judges
 * every default and bound so programmatic construction that bypasses
 * Schemastery normalization still fails loud instead of running with hidden
 * defaults (the explicit-resolve contract).
 *
 * @module dsh-mcp-panel/config
 */

import z from '@deepseek-ai/schemastery'
import { catalogOverlayIssues } from './catalog.ts'
import type { CatalogEntry } from './catalog.ts'

/** Default per-probe timeout in milliseconds. */
export const DEFAULT_PROBE_TIMEOUT_MS = 10_000

/** Ceiling for a single probe timeout: a probe is a one-shot HTTP call. */
export const MAX_PROBE_TIMEOUT_MS = 300_000

/** Default cap on probe records shown in the panel. */
export const DEFAULT_MAX_PROBES = 10

/** Ceiling on the suggested panel refresh interval (1 hour). */
export const MAX_REFRESH_INTERVAL_MS = 3_600_000

/** Languages the `/mcp` command renders in (mirrors the five-language READMEs). */
export type OutputLanguage = 'en' | 'zh' | 'es' | 'pt' | 'hi'

/**
 * Whether the tool trial console is enabled. The trial path runs MCP tools
 * through the official `ctx.tools.execute` pipeline, so permission policy,
 * guards, and approval stay in force exactly as for model calls.
 */
export const DEFAULT_TRIAL_ENABLED = true

/** Default panel-side deadline for one trial tool call (ms). */
export const DEFAULT_TRIAL_TIMEOUT_MS = 120_000

/** Ceiling for one trial call: the tool may block on a remote server. */
export const MAX_TRIAL_TIMEOUT_MS = 600_000

/** Default cap on the trial result payload (chars of the JSON projection). */
export const DEFAULT_TRIAL_MAX_RESULT_CHARS = 60_000

/** Ceiling on the trial result payload. */
export const MAX_TRIAL_RESULT_CHARS = 500_000

/**
 * Whether profile-patch writes are allowed at all (kill switch; default
 * FALSE). A profile patch can add a stdio `command:` that the host spawns on
 * the next loader pass, so writing is remote code execution by design and
 * must be opted into explicitly (`writeEnabled: true`).
 */
export const DEFAULT_WRITE_ENABLED = false

/**
 * Whether a write may proceed with no running agent to approve it (default
 * false). Settings-page writes happen outside a turn, so they have no
 * `ctx.approval` channel; enabling this means trusting every code path that
 * can reach the same settings page with profile-write authority.
 */
export const DEFAULT_UNATTENDED_WRITES = false

/** Default number of `cordis.patch.yml` backups retained per write. */
export const DEFAULT_BACKUP_COUNT = 5

/** Ceiling on retained backups. */
export const MAX_BACKUP_COUNT = 50

/** Configuration for the MCP management console. */
export interface Config {
  /** Register the optional `mcp_probe` connectivity tool (default true). */
  probeEnabled?: boolean
  /** Per-probe timeout in milliseconds (default 10000). */
  probeTimeoutMs?: number
  /** Cap on probe records shown in the panel (default 10). */
  maxProbes?: number
  /** Suggested panel refresh interval in ms; 0 = on demand only (default 0). */
  refreshIntervalMs?: number
  /** Output language of the `/mcp` command (default en). */
  outputLanguage?: OutputLanguage
  /** Periodically probe streamable-http servers in the background (default false). */
  passiveProbeEnabled?: boolean
  /** Passive probe interval in milliseconds (default 60000). */
  passiveProbeIntervalMs?: number
  /** Enable the tool trial console (settings tab + /mcp call). Default true. */
  trialEnabled?: boolean
  /** Panel-side deadline for one trial tool call in ms (default 120000). */
  trialTimeoutMs?: number
  /** Cap on the trial result payload in chars (default 60000). */
  trialMaxResultChars?: number
  /** Whether profile-patch writes are allowed at all (kill switch). Default false. */
  writeEnabled?: boolean
  /**
   * Whether settings-page writes may proceed with no running agent to approve
   * them (default false). Only consulted after `writeEnabled: true`.
   */
  allowUnattendedWrites?: boolean
  /** Verify each write against the loader's re-applied state before reporting success (default true; issue #27 hardening — a skipped patch must not read as success). */
  writeVerifyEnabled?: boolean
  /** Polling budget for write verification in ms (default 3000). */
  writeVerifyTimeoutMs?: number
  /** Number of `cordis.patch.yml` backups retained per write (default 5). */
  backupCount?: number
  /** User overlay for the recommended MCP server catalog: entries append to the built-in directory, and an entry with the same `id` replaces the built-in one. */
  catalogEntries?: CatalogEntry[]
}

/** Fully resolved configuration captured at plugin load. */
export interface ResolvedConfig {
  /** Whether the `mcp_probe` tool is registered. */
  probeEnabled: boolean
  /** Per-probe timeout in milliseconds. */
  probeTimeoutMs: number
  /** Cap on probe records shown in the panel. */
  maxProbes: number
  /** Suggested panel refresh interval in ms (0 = on demand). */
  refreshIntervalMs: number
  /** Output language of the `/mcp` command. */
  outputLanguage: OutputLanguage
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
  /** Whether each write is verified against the loader before reporting success. */
  writeVerifyEnabled: boolean
  /** Polling budget for write verification in ms. */
  writeVerifyTimeoutMs: number
  /** Number of patch backups retained per write. */
  backupCount: number
  /** User catalog overlay (validated; empty = built-in directory only). */
  catalogEntries: readonly CatalogEntry[]
}

/** Schemastery schema for loader-validated configuration. */
export const Config: z<Config> = z.object({
  probeEnabled: z.boolean().default(true),
  probeTimeoutMs: z.number().min(1).max(MAX_PROBE_TIMEOUT_MS).default(DEFAULT_PROBE_TIMEOUT_MS),
  maxProbes: z.number().min(1).max(100).default(DEFAULT_MAX_PROBES),
  refreshIntervalMs: z.number().min(0).max(MAX_REFRESH_INTERVAL_MS).default(0),
  outputLanguage: z.union(['en', 'zh', 'es', 'pt', 'hi'] as const).default('en'),
  passiveProbeEnabled: z.boolean().default(false),
  passiveProbeIntervalMs: z.number().min(1_000).max(MAX_REFRESH_INTERVAL_MS).default(60_000),
  trialEnabled: z.boolean().default(DEFAULT_TRIAL_ENABLED),
  trialTimeoutMs: z.number().min(1).max(MAX_TRIAL_TIMEOUT_MS).default(DEFAULT_TRIAL_TIMEOUT_MS),
  trialMaxResultChars: z.number().min(1_000).max(MAX_TRIAL_RESULT_CHARS).default(DEFAULT_TRIAL_MAX_RESULT_CHARS),
  writeEnabled: z.boolean().default(DEFAULT_WRITE_ENABLED),
  allowUnattendedWrites: z.boolean().default(DEFAULT_UNATTENDED_WRITES),
  writeVerifyEnabled: z.boolean().default(true),
  writeVerifyTimeoutMs: z.number().min(100).max(30_000).default(3_000),
  backupCount: z.number().min(1).max(MAX_BACKUP_COUNT).default(DEFAULT_BACKUP_COUNT),
  catalogEntries: z.array(z.any()).default([]),
})

/**
 * Resolve raw config to the runtime policy, re-validating defaults and bounds.
 *
 * @param config - raw loader config; `undefined` for a bare row.
 * @returns the frozen resolved config.
 */
export function resolveConfig(config: Config | undefined): ResolvedConfig {
  const probeEnabled = config?.probeEnabled ?? true
  if (typeof probeEnabled !== 'boolean') {
    throw new TypeError('dsh-mcp-panel: config.probeEnabled must be a boolean')
  }
  const probeTimeoutMs = config?.probeTimeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS
  if (!Number.isFinite(probeTimeoutMs) || probeTimeoutMs < 1 || probeTimeoutMs > MAX_PROBE_TIMEOUT_MS) {
    throw new Error(`dsh-mcp-panel: config.probeTimeoutMs must be a finite number between 1 and ${MAX_PROBE_TIMEOUT_MS}`)
  }
  const maxProbes = config?.maxProbes ?? DEFAULT_MAX_PROBES
  if (!Number.isInteger(maxProbes) || maxProbes < 1 || maxProbes > 100) {
    throw new Error('dsh-mcp-panel: config.maxProbes must be an integer between 1 and 100')
  }
  const refreshIntervalMs = config?.refreshIntervalMs ?? 0
  if (!Number.isFinite(refreshIntervalMs) || refreshIntervalMs < 0 || refreshIntervalMs > MAX_REFRESH_INTERVAL_MS) {
    throw new Error(`dsh-mcp-panel: config.refreshIntervalMs must be a finite number between 0 and ${MAX_REFRESH_INTERVAL_MS}`)
  }
  const outputLanguage = config?.outputLanguage ?? 'en'
  if (outputLanguage !== 'en' && outputLanguage !== 'zh' && outputLanguage !== 'es' && outputLanguage !== 'pt' && outputLanguage !== 'hi') {
    throw new Error(`dsh-mcp-panel: config.outputLanguage must be one of "en", "zh", "es", "pt", "hi", got ${JSON.stringify(outputLanguage)}`)
  }
  const passiveProbeEnabled = config?.passiveProbeEnabled ?? false
  if (typeof passiveProbeEnabled !== 'boolean') {
    throw new TypeError('dsh-mcp-panel: config.passiveProbeEnabled must be a boolean')
  }
  const passiveProbeIntervalMs = config?.passiveProbeIntervalMs ?? 60_000
  if (!Number.isFinite(passiveProbeIntervalMs) || passiveProbeIntervalMs < 1_000 || passiveProbeIntervalMs > MAX_REFRESH_INTERVAL_MS) {
    throw new Error(`dsh-mcp-panel: config.passiveProbeIntervalMs must be a finite number between 1000 and ${MAX_REFRESH_INTERVAL_MS}`)
  }
  const trialEnabled = config?.trialEnabled ?? DEFAULT_TRIAL_ENABLED
  if (typeof trialEnabled !== 'boolean') {
    throw new TypeError('dsh-mcp-panel: config.trialEnabled must be a boolean')
  }
  const trialTimeoutMs = config?.trialTimeoutMs ?? DEFAULT_TRIAL_TIMEOUT_MS
  if (!Number.isFinite(trialTimeoutMs) || trialTimeoutMs < 1 || trialTimeoutMs > MAX_TRIAL_TIMEOUT_MS) {
    throw new Error(`dsh-mcp-panel: config.trialTimeoutMs must be a finite number between 1 and ${MAX_TRIAL_TIMEOUT_MS}`)
  }
  const trialMaxResultChars = config?.trialMaxResultChars ?? DEFAULT_TRIAL_MAX_RESULT_CHARS
  if (!Number.isInteger(trialMaxResultChars) || trialMaxResultChars < 1_000 || trialMaxResultChars > MAX_TRIAL_RESULT_CHARS) {
    throw new Error(`dsh-mcp-panel: config.trialMaxResultChars must be an integer between 1000 and ${MAX_TRIAL_RESULT_CHARS}`)
  }
  const writeEnabled = config?.writeEnabled ?? DEFAULT_WRITE_ENABLED
  if (typeof writeEnabled !== 'boolean') {
    throw new TypeError('dsh-mcp-panel: config.writeEnabled must be a boolean')
  }
  const allowUnattendedWrites = config?.allowUnattendedWrites ?? DEFAULT_UNATTENDED_WRITES
  if (typeof allowUnattendedWrites !== 'boolean') {
    throw new TypeError('dsh-mcp-panel: config.allowUnattendedWrites must be a boolean')
  }
  const writeVerifyEnabled = config?.writeVerifyEnabled ?? true
  if (typeof writeVerifyEnabled !== 'boolean') {
    throw new TypeError('dsh-mcp-panel: config.writeVerifyEnabled must be a boolean')
  }
  const writeVerifyTimeoutMs = config?.writeVerifyTimeoutMs ?? 3_000
  if (!Number.isInteger(writeVerifyTimeoutMs) || writeVerifyTimeoutMs < 100 || writeVerifyTimeoutMs > 30_000) {
    throw new Error('dsh-mcp-panel: config.writeVerifyTimeoutMs must be an integer between 100 and 30000')
  }
  const backupCount = config?.backupCount ?? DEFAULT_BACKUP_COUNT
  if (!Number.isInteger(backupCount) || backupCount < 1 || backupCount > MAX_BACKUP_COUNT) {
    throw new Error(`dsh-mcp-panel: config.backupCount must be an integer between 1 and ${MAX_BACKUP_COUNT}`)
  }
  const catalogOverlay = config?.catalogEntries ?? []
  const catalogIssues = catalogOverlayIssues(catalogOverlay)
  if (catalogIssues.length > 0) {
    throw new Error(`dsh-mcp-panel: config.catalogEntries invalid — ${catalogIssues.map(issue => `${issue.field}: ${issue.text}`).join(' ')}`)
  }
  const catalogEntries = catalogOverlay as CatalogEntry[]
  return Object.freeze({
    probeEnabled,
    probeTimeoutMs,
    maxProbes,
    refreshIntervalMs,
    outputLanguage,
    passiveProbeEnabled,
    passiveProbeIntervalMs,
    trialEnabled,
    trialTimeoutMs,
    trialMaxResultChars,
    writeEnabled,
    allowUnattendedWrites,
    writeVerifyEnabled,
    writeVerifyTimeoutMs,
    backupCount,
    catalogEntries,
  })
}
