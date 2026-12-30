import { describe, expect, it } from 'vitest'
import { detectMcpAppsTools, isValidUiResourceUri, summarizeServerMcpApps } from '../src/mcp-apps.ts'

describe('dsh-mcp-panel SEP-1865 MCP Apps detection', () => {
  it('validates ui:// URIs and rejects unsafe schemes or traversal', () => {
    expect(isValidUiResourceUri('ui://analytics/chart.html')).toBe(true)
    expect(isValidUiResourceUri('ui://analytics/../escape')).toBe(false)
    expect(isValidUiResourceUri('javascript:alert(1)')).toBe(false)
    expect(isValidUiResourceUri('data:text/html,hi')).toBe(false)
  })

  it('detects SEP-1865 _meta.ui.resourceUri tools and summarizes per server', () => {
    const tools = [
      {
        name: 'render_dashboard',
        server: 'bi-mcp',
        _meta: { ui: { resourceUri: 'ui://bi-mcp/dashboard', prefersBorder: false, csp: { connectDomains: [] } } },
      },
      {
        name: 'legacy_ui_tool',
        server: 'bi-mcp',
        _meta: { 'ui/resourceUri': 'ui://bi-mcp/legacy-view' },
      },
      {
        name: 'bad_uri_tool',
        server: 'bi-mcp',
        _meta: { ui: { resourceUri: 'javascript:alert(1)' } },
      },
      {
        name: 'plain_query',
        server: 'bi-mcp',
      },
    ]

    const detected = detectMcpAppsTools(tools)
    expect(detected).toHaveLength(2)
    expect(detected[0].iframeBridgePackage).toBe('dsh-mcp-iframe')
    expect(detected[0].prefersBorder).toBe(false)
    expect(detected[0].hasCsp).toBe(true)

    const summary = summarizeServerMcpApps('bi-mcp', tools)
    expect(summary.totalTools).toBe(4)
    expect(summary.uiToolCount).toBe(2)
    expect(summary.supportsMcpApps).toBe(true)
    expect(summary.recommendedHostPlugin).toBe('dsh-mcp-iframe')
  })
})
