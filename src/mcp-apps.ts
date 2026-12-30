/**
 * SEP-1865 MCP Apps (`ui://`) detection and server-level aggregation for `dsh-mcp-panel`.
 * Links MCP tools declaring `_meta.ui.resourceUri` to `dsh-mcp-iframe` without exposing
 * any secret headers or tokens in snapshots.
 */

const UI_URI_RE = /^ui:\/\/([a-zA-Z0-9._-]+)(\/[a-zA-Z0-9._~:/?#[\]@!$&'()*+,;=%-]*)?$/

export interface McpToolUiCandidate {
  readonly name: string
  readonly server?: string
  readonly _meta?: Record<string, unknown>
  readonly meta?: Record<string, unknown>
}

export interface McpAppToolDescriptor {
  readonly toolName: string
  readonly serverName: string | null
  readonly resourceUri: string
  readonly prefersBorder: boolean
  readonly hasCsp: boolean
  readonly iframeBridgePackage: 'dsh-mcp-iframe'
}

export interface ServerMcpAppsSummary {
  readonly serverName: string
  readonly totalTools: number
  readonly uiToolCount: number
  readonly supportsMcpApps: boolean
  readonly recommendedHostPlugin: 'dsh-mcp-iframe' | null
  readonly uiTools: readonly McpAppToolDescriptor[]
}

export function isValidUiResourceUri(uri: unknown): uri is string {
  if (typeof uri !== 'string') return false
  const trimmed = uri.trim()
  if (!UI_URI_RE.test(trimmed)) return false
  if (trimmed.includes('..') || /[\r\n\0]/.test(trimmed)) return false
  return true
}

function readUiBlock(tool: McpToolUiCandidate): Record<string, unknown> | null {
  const meta = (tool._meta ?? tool.meta) as Record<string, unknown> | undefined
  if (!meta || typeof meta !== 'object') return null
  const ui = meta.ui
  if (ui && typeof ui === 'object') return ui as Record<string, unknown>
  if (typeof meta['ui/resourceUri'] === 'string') {
    return { resourceUri: meta['ui/resourceUri'] }
  }
  return null
}

export function detectMcpAppsTools(tools: readonly McpToolUiCandidate[]): readonly McpAppToolDescriptor[] {
  const found: McpAppToolDescriptor[] = []
  for (const tool of tools) {
    if (!tool || typeof tool.name !== 'string') continue
    const ui = readUiBlock(tool)
    if (!ui) continue
    const rawUri = ui.resourceUri
    if (!isValidUiResourceUri(rawUri)) continue
    found.push({
      toolName: tool.name,
      serverName: typeof tool.server === 'string' ? tool.server : null,
      resourceUri: rawUri.trim(),
      prefersBorder: ui.prefersBorder !== false,
      hasCsp: Boolean(ui.csp && typeof ui.csp === 'object'),
      iframeBridgePackage: 'dsh-mcp-iframe',
    })
  }
  return found
}

export function summarizeServerMcpApps(
  serverName: string,
  tools: readonly McpToolUiCandidate[]
): ServerMcpAppsSummary {
  const scoped = tools.filter((t) => !t.server || t.server === serverName)
  const uiTools = detectMcpAppsTools(scoped).map((item) => ({
    ...item,
    serverName: item.serverName ?? serverName,
  }))
  return {
    serverName,
    totalTools: scoped.length,
    uiToolCount: uiTools.length,
    supportsMcpApps: uiTools.length > 0,
    recommendedHostPlugin: uiTools.length > 0 ? 'dsh-mcp-iframe' : null,
    uiTools,
  }
}
