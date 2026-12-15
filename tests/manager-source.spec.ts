/**
 * C2 regression: the panel's data-source priority. The official MCP manager
 * (`ctx.mcpManager` in the standard web/SDK profiles, and its declaring
 * Loader rows as the fallback) is the PRIMARY source; standalone
 * `@deepseek-ai/dsh-mcp-client` rows stay the fallback. These tests prove the
 * snapshot lists manager-owned servers with name/status/tool count/enabled
 * facts, and that the empty state distinguishes "nothing configured" from
 * "a manager is composed but unreadable".
 *
 * @module dsh-mcp-panel/test/manager-source
 */

import { describe, expect, it, vi } from 'vitest'
import { mountHarness, mcpRow, moduleRow } from './harness.ts'
import { MCP_MANAGER_MODULE, MCP_MANAGER_SERVER_MODULE, readMcpManager } from '../src/manager-source.ts'
import { emptyStateOf, presentMcpPanel } from '../src/client/present.ts'

/** A manager entries dictionary shaped like the resolved `config.servers` snapshot. */
const SERVER_ENTRIES = {
  web: {
    transport: 'streamable-http',
    url: 'http://localhost:3000/mcp',
    headers: { Authorization: 'Bearer super-secret' },
    enabled: true,
    toolLoading: 'on-demand',
    reconnect: { enabled: true, maxAttempts: 3 },
  },
  cli: {
    transport: 'stdio',
    command: 'node',
    args: ['server.js'],
    enabled: false,
  },
}

/** A fake manager service with the real service's read face. */
function fakeManager(overrides: Record<string, unknown> = {}) {
  return {
    config: { servers: { get: () => SERVER_ENTRIES } },
    list: () => [
      { name: 'web', configured: true, status: { state: 'connected', toolCount: 4, connectedAt: 111 } },
      { name: 'cli', configured: true, status: { state: 'disabled' } },
      {
        name: 'plugin-srv',
        configured: true,
        status: { state: 'reconnecting', attempt: 2, maxAttempts: 5, nextRetryAtMs: Date.now() + 2_000, lastError: 'connect ECONNREFUSED' },
      },
    ],
    ...overrides,
  }
}

/** A fake background-job registry that exposes the captured run spec. */
function fakeJobs() {
  const started: Array<{ label: string; run: () => unknown }> = []
  return {
    started,
    attachController: () => () => undefined,
    start: (spec: { label: string; run: () => unknown }) => {
      started.push({ label: spec.label, run: spec.run })
      return 'mcp-probe-1'
    },
    list: () => [],
  }
}

describe('C2 data-source priority', () => {
  it('lists manager-owned servers with status, tool count, and enabled facts', async () => {
    const harness = await mountHarness([], {}, undefined, { mcpManager: fakeManager() })
    const snapshot = harness.service.status()
    expect(snapshot.sources).toEqual({ manager: 'service', managerReadable: true, managerServerCount: 3, loaderServerCount: 0 })
    expect(snapshot.observed).toBe(true)
    const byName = new Map(snapshot.servers.map(view => [view.serverName, view]))
    expect([...byName.keys()]).toEqual(['cli', 'plugin-srv', 'web'])

    const web = byName.get('web')!
    expect(web.source).toBe('manager')
    expect(web.entryId).toBe('')
    expect(web.transport).toBe('streamable-http')
    expect(web.target).toBe('http://localhost:3000/mcp')
    expect(web.enabled).toBe(true)
    expect(web.phase).toBe('connected')
    expect(web.statusSource).toBe('manager')
    // No tools registered in this scope, so the manager's connected count is used.
    expect(web.toolCount).toBe(4)
    // The on-demand loading policy is a visible config fact (#65).
    expect(web.configuredNote).toContain('tools on demand')
    // Secret VALUES never cross into the snapshot: the config view carries
    // header key names only, never their values.
    expect(web.config?.headerKeys).toEqual(['Authorization'])
    expect(web.config?.url).toBe('http://localhost:3000/mcp')
    expect(JSON.stringify(snapshot)).not.toContain('super-secret')

    const cli = byName.get('cli')!
    expect(cli.enabled).toBe(false)
    expect(cli.phase).toBe('disabled')

    const plugin = byName.get('plugin-srv')!
    expect(plugin.transport).toBe('unknown')
    expect(plugin.target).toBe('(manager registration)')
    expect(plugin.phase).toBe('waiting')
    expect(plugin.attempt).toBe(2)
    expect(plugin.maxAttempts).toBe(5)
    expect(plugin.lastError).toContain('ECONNREFUSED')
  })

  it('counts tools registered under a manager server namespace', async () => {
    const harness = await mountHarness([], {}, undefined, { mcpManager: fakeManager() })
    // Register two model-facing MCP tools the way the official client does.
    harness.ctx.tools.register({
      name: 'mcp__web__echo',
      description: 'echo',
      parameters: {},
      output: { schema: { type: 'null' }, render: () => [] },
      execute: () => Promise.resolve(null),
    })
    harness.ctx.tools.register({
      name: 'mcp__web__time',
      description: 'time',
      parameters: {},
      output: { schema: { type: 'null' }, render: () => [] },
      execute: () => Promise.resolve(null),
    })
    const web = harness.service.status().servers.find(view => view.serverName === 'web')
    expect(web?.toolCount).toBe(2)
    expect(web?.tools.map(tool => tool.name)).toEqual(['mcp__web__echo', 'mcp__web__time'])
  })

  it('keeps standalone client rows as the fallback when no manager exists', async () => {
    const harness = await mountHarness([mcpRow('mcp-legacy', {
      serverName: 'legacy',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', 'legacy-server'],
    })])
    const snapshot = harness.service.status()
    expect(snapshot.sources.manager).toBe('absent')
    expect(snapshot.sources.loaderServerCount).toBe(1)
    expect(snapshot.servers.map(view => [view.serverName, view.source, view.entryId]))
      .toEqual([['legacy', 'loader', 'mcp-legacy']])
  })

  it('prefers the manager for a name declared by both sources', async () => {
    const harness = await mountHarness([
      mcpRow('mcp-web-legacy', { serverName: 'web', transport: 'stdio', command: 'old' }),
    ], {}, undefined, { mcpManager: fakeManager() })
    const views = harness.service.status().servers.filter(view => view.serverName === 'web')
    expect(views).toHaveLength(1)
    expect(views[0]!.source).toBe('manager')
    expect(views[0]!.transport).toBe('streamable-http')
  })

  it('reports a composed-but-unreadable manager instead of claiming no configuration', async () => {
    // Both read channels refuse: enumerate() is impossible, but the manager
    // IS composed, which the panel must say instead of "nothing configured".
    const unreadable = {
      config: { servers: { get: () => { throw new Error('revision mismatch') } } },
      list: () => { throw new Error('service unavailable') },
    }
    const harness = await mountHarness([], {}, undefined, { mcpManager: unreadable })
    const snapshot = harness.service.status()
    expect(snapshot.servers).toEqual([])
    expect(snapshot.sources.manager).toBe('service')
    expect(snapshot.sources.managerReadable).toBe(false)
    const presented = presentMcpPanel(snapshot)
    expect(presented.empty).toBe(true)
    expect(emptyStateOf(snapshot)).toBe('manager-unreadable')
  })
})

describe('C2 Loader-row fallback (manager service absent)', () => {
  it('reads servers from the manager row config when the service is not composed', async () => {
    const harness = await mountHarness([
      moduleRow('mcp', MCP_MANAGER_MODULE, { servers: { docs: { transport: 'stdio', command: 'docs-server' } } }),
    ])
    const read = readMcpManager(harness.ctx)
    expect(read.mode).toBe('loader')
    expect(read.readable).toBe(true)
    expect(read.servers.map(server => server.name)).toEqual(['docs'])
    const snapshot = harness.service.status()
    expect(snapshot.sources).toMatchObject({ manager: 'loader', managerReadable: true, managerServerCount: 1 })
    const docs = snapshot.servers[0]!
    expect(docs.source).toBe('manager')
    expect(docs.transport).toBe('stdio')
    expect(docs.target).toBe('docs-server')
    expect(docs.phase).toBe('unknown')
    expect(snapshot.observed).toBe(false)
  })

  it('lists manager server rows declared as their own Loader rows', async () => {
    const harness = await mountHarness([
      moduleRow('mcp-server-a', MCP_MANAGER_SERVER_MODULE, { serverName: 'a', transport: 'streamable-http', url: 'https://example.test/mcp' }),
      moduleRow('mcp-server-b', MCP_MANAGER_SERVER_MODULE, { serverName: 'b', transport: 'stdio', command: 'node' }, 2, true),
    ])
    const snapshot = harness.service.status()
    expect(snapshot.sources.manager).toBe('loader')
    expect(snapshot.servers.map(view => [view.serverName, view.enabled, view.phase]))
      .toEqual([['a', true, 'unknown'], ['b', false, 'disposed']])
  })

  it('reports an unreadable manager row dictionary honestly', async () => {
    const harness = await mountHarness([
      moduleRow('mcp', MCP_MANAGER_MODULE, { servers: { __jsExpr: 'config.servers' } }),
    ])
    const snapshot = harness.service.status()
    expect(snapshot.servers).toEqual([])
    expect(snapshot.sources.manager).toBe('loader')
    expect(snapshot.sources.managerReadable).toBe(false)
    expect(emptyStateOf(snapshot)).toBe('manager-unreadable')
  })
})

describe('C2 manager-backed probe', () => {
  it('probes a manager-owned server through the manager probe operation', async () => {
    const jobs = fakeJobs()
    const probe = vi.fn(async () => ({
      ok: true,
      serverInfo: { name: 'demo', version: '1.2.3' },
      toolNames: ['a', 'b'],
      truncated: false,
      durationMs: 42,
      closeConfirmed: true,
    }))
    const harness = await mountHarness([], {}, jobs as never, { mcpManager: fakeManager({ probe }) })
    const started = harness.service.probe('web')
    expect(started.jobId).toBe('mcp-probe-1')
    expect(jobs.started).toHaveLength(1)
    expect(jobs.started[0]!.label).toBe('mcp_probe web')
    const outcome = await (jobs.started[0]!.run() as { done: Promise<{ status: string; detail: string }> }).done
    expect(probe).toHaveBeenCalledWith('web', expect.objectContaining({ signal: expect.any(AbortSignal) }))
    expect(outcome.status).toBe('completed')
    expect(outcome.detail).toContain('demo 1.2.3')
    expect(outcome.detail).toContain('2 tools')
  })

  it('still rejects a name no source owns', async () => {
    const harness = await mountHarness([], {}, fakeJobs() as never, { mcpManager: fakeManager() })
    expect(() => harness.service.probe('missing')).toThrow(/not a configured MCP server/u)
  })
})
