/**
 * `dsh-mcp-panel` — the MCP management console for the official DeepSeek
 * Harness MCP client (`@deepseek-ai/dsh-mcp-client`).
 *
 * The official client stays the ONLY bridge — one plugin instance per MCP
 * server in the profile's composition. This plugin is its experience layer:
 *
 * - the `mcpPanel` Remote service: status snapshot (loader rows + tool
 *   registry + the shipped upstream `mcp/status` seam), plus the console
 *   actions `previewPatch` / `writePatch` (append-only profile-patch CRUD
 *   behind a two-step preview token and an explicit consent gate, with
 *   automatic backups; writes default OFF) and `callTool` (a tool trial
 *   through the OFFICIAL `ctx.tools.execute` pipeline, so permission policy
 *   and approval stay in force);
 * - the `/mcp` command where a command registry exists (status, tools,
 *   health diagnostics, patch suggestions, and pipeline trial calls);
 * - the optional `mcp_probe` background-job tool where a job registry exists;
 * - the browser half: an "MCP" tab in Plugins with server CRUD,
 *   the tool trial console, health diagnostics, and probes.
 *
 * Hard boundaries kept intact: configured env/header VALUES never enter a
 * snapshot; generated patches contain no `!!js` expressions; writes are
 * append-only and always backed up; the panel never fabricates connection
 * state; the panel injects NO prompt sections (tool descriptions only, in
 * the official client's minimal style).
 *
 * Function plugin — no default export (the Loader unwraps
 * `exports.default ?? exports`).
 *
 * @module dsh-mcp-panel
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-commands'
import type {} from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-jobs'
import type {} from '@deepseek-ai/dsh-mcp-manager/types'
import { Config, resolveConfig } from './config.ts'
import { mcpCommand } from './command.ts'
import { mcpProbeTool } from './probe.ts'
import { McpPanelService } from './service.ts'
import { DEFAULT_CATALOG, mergeCatalog } from './catalog.ts'
import { MCP_STATUS_EVENT, type McpStatusQuery } from './upstream.ts'

// Service Definition — the panel contract: McpPanelService (Remote namespace mcpPanel), the snapshot wire schema, and the config schema.
export const name = 'mcp-panel'

/** Hard services: the facts the console reads. `commands`/`jobs` are optional children. */
export const inject = ['tools', 'loader']

export { Config, resolveConfig } from './config.ts'
export { McpPanelService, type ProfileWriteAudit } from './service.ts'
export { mcpCommand, parseMcpArgs, renderList, renderPatchSuggestion, renderServer, renderTools, renderTrialCall, renderHealth } from './command.ts'
export { groupMcpTools, countServerTools } from './grouping.ts'
export { aggregateServerView, aggregateSnapshot, configViewOf, deriveTarget, serverNameOf } from './aggregate.ts'
export { sanitizeError, sanitizeText, sanitizeUrl } from './sanitize.ts'
export { diagnoseServer, type McpDiagnostic, type McpSuggestionCode, type McpHealthFacts } from './diagnostics.ts'
export { probeEndpoint, probeJob, mcpProbeTool, MCP_PROTOCOL_VERSION, DEPRECATED_MCP_TRANSPORTS, isDeprecatedMcpTransport } from './probe.ts'
export {
  validateServerConfig,
  mergeServerConfig,
  redactPatchOp,
  renderPatchFragment,
  resolvePatchOp,
  nextEntryId,
  defaultEntryId,
  yamlScalar,
  REDACTED_SECRET,
  type McpServerConfigInput,
  type McpPatchOp,
  type McpPatchResolution,
} from './patch.ts'
export { appendPatchFragment, type PatchAppendResult, type PatchRestoreResult } from './write.ts'
export { WriteTokenStore, WRITE_TOKEN_TTL_MS, type WriteTokenCheck, type WriteTokenFailureReason, type WriteTokenIssue } from './token.ts'
export { createTrialCaller, validateTrialRequest, RESOURCE_TOOL_NAMES, RESOURCE_TOOL_SET, type McpTrialRequest, type McpTrialResult } from './trial.ts'
export { MCP_STATUS_EVENT, type McpStatusPayload, type McpStatusQuery, type McpServerStatus } from './upstream.ts'
export { DEFAULT_CATALOG, CATALOG_SCHEMA, mergeCatalog, catalogToConfigInput, catalogIssues, catalogOverlayIssues } from './catalog.ts'
export type { CatalogEntry, CatalogIssue } from './catalog.ts'
export { exportMcpConfigs, parseMcpConfigsImport, dryRunMcpConfigsImport, MCP_CONFIG_EXPORT_SCHEMA } from './config-io.ts'
export type { McpConfigExportRow, McpConfigImportRow, McpConfigImportDryRun, StrippedImportSecret } from './config-io.ts'
export { detectMcpAppsTools, summarizeServerMcpApps, isValidUiResourceUri } from './mcp-apps.ts'
export type { McpToolUiCandidate, McpAppToolDescriptor, ServerMcpAppsSummary } from './mcp-apps.ts'
export type * from './wire.ts'

/**
 * Mount the console: the snapshot/action service, the upstream status seam
 * consumer, the `/mcp` command (when commands exist), and the probe tool
 * (when enabled and a job registry exists).
 *
 * @param ctx - context carrying tools + loader.
 * @param config - raw loader config; defaults applied through {@link resolveConfig}.
 */
export async function apply(ctx: Context, config: Config): Promise<void> {
  const fiber = ctx.fiber as { isDisposed?: boolean; isLive?: boolean; uid?: number | null; signal?: AbortSignal } | undefined
  if (fiber?.isDisposed || (typeof fiber?.isLive === 'boolean' ? !fiber.isLive : fiber?.uid === null) || fiber?.signal?.aborted) return
  const resolved = resolveConfig(config)

  // Service Provider — mounts McpPanelService and registers the /mcp command and the probe tool through their registries.
  // The service has injects, so its fiber activates asynchronously — await it
  // before reading the instance the command and probe closures capture.
  const catalog = mergeCatalog(DEFAULT_CATALOG, resolved.catalogEntries)
  await ctx.plugin(McpPanelService, {
    probeTimeoutMs: resolved.probeTimeoutMs,
    maxProbes: resolved.maxProbes,
    refreshIntervalMs: resolved.refreshIntervalMs,
    passiveProbeEnabled: resolved.passiveProbeEnabled,
    passiveProbeIntervalMs: resolved.passiveProbeIntervalMs,
    trialEnabled: resolved.trialEnabled,
    trialTimeoutMs: resolved.trialTimeoutMs,
    trialMaxResultChars: resolved.trialMaxResultChars,
    writeEnabled: resolved.writeEnabled,
    allowUnattendedWrites: resolved.allowUnattendedWrites,
    writeVerifyEnabled: resolved.writeVerifyEnabled,
    writeVerifyTimeoutMs: resolved.writeVerifyTimeoutMs,
    backupCount: resolved.backupCount,
    catalog,
  })
  // A02: mounting the service opens an await window inside `apply`. If this
  // fiber was disposed while it resolved, stop here — a listener or tool
  // registration now would either throw INACTIVE_EFFECT or leak into a dead
  // fiber (a remount runs this whole path again).
  if (fiber?.isDisposed || (typeof fiber?.isLive === 'boolean' ? !fiber.isLive : fiber?.uid === null) || fiber?.signal?.aborted) return
  const service = ctx.get('mcpPanel') as McpPanelService

  // Consumer — consumes the shipped mcp/status seam (live events + one-shot query seed) and feeds observations to the panel service.
  // Consume the shipped upstream seam: live events plus a one-shot query
  // seed from the (optional) status service when it is already mounted.
  ctx.on(MCP_STATUS_EVENT, (payload) => { service.observe(payload) })
  // The manager publishes status transitions while it is live. Its event is
  // not forwarded to browsers; the panel's client watches the manager Remote
  // stream and re-reads this snapshot, while the Host counts transitions here.
  ctx.on('mcp-manager/status', (serverName, status) => { service.observeManagerStatus(serverName, status) })
  const query = ctx.get('mcpStatus') as McpStatusQuery | undefined
  if (query !== undefined) {
    for (const status of query.list()) service.observe(status)
  }

  // The /mcp command: only where a human-command registry is composed.
  ctx.inject(['commands'], (scope) => {
    const scopeFiber = (scope as unknown as { fiber?: { isDisposed?: boolean; signal?: AbortSignal } }).fiber
    if (fiber?.isDisposed || fiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) return
    scope.effect(() => scope.commands.register(mcpCommand(service, resolved.outputLanguage)), 'dsh-mcp-panel: /mcp command')
  })

  // The jobs controller serves the panel probe action AND the optional tool.
  ctx.inject(['jobs'], (scope) => {
    const scopeFiber = (scope as unknown as { fiber?: { isDisposed?: boolean; signal?: AbortSignal } }).fiber
    if (fiber?.isDisposed || fiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) return
    scope.effect(() => scope.jobs.attachController('dsh-mcp-panel'), 'dsh-mcp-panel: jobs controller')
    if (resolved.probeEnabled) {
      scope.effect(() => scope.tools.register(mcpProbeTool(service, scope.jobs, resolved.probeTimeoutMs)), 'dsh-mcp-panel: probe tool')
    }
  })
}
