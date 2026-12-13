/**
 * Host-line compatibility regression for issue #68.
 *
 * `@deepseek-ai/dsh-tools@0.2.2-rc.5` — the host line shipped by DSH Desktop
 * 0.14.1 and the current npm stable line — exposes `tools.schemas()` and has
 * NO `tools.getAll()` (`getAll()` first shipped in 0.2.3-alpha.4). `status()`
 * used to call `getAll()` unconditionally, which took down BOTH panel data
 * paths on that line: the Settings MCP tab (`mcpPanel/status`) and the `/mcp`
 * list command.
 *
 * These tests mount the real plugin against a MINIMAL context whose `tools`
 * service is a hand-written face, so the old and current registry APIs can be
 * exercised without a host install:
 *
 * - `schemas()` only → the snapshot must come from the adapted fallback;
 * - `getAll()` present → it must win (the current-line behavior is unchanged);
 * - neither read → `status()` must still not throw (defensive empty inventory).
 *
 * @module dsh-mcp-panel/test/legacy-tools.spec
 */

import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import CommandRuntime from '@deepseek-ai/dsh-commands'
import { SessionId } from '@deepseek-ai/dsh-session'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionStore from '@deepseek-ai/dsh-session-store'
import type { McpPanelService } from '../src/service.ts'
import { createLiveSession, makeAgent, mcpRow, type FakeEntry } from './harness.ts'

const WEB_CONFIG = {
  serverName: 'web',
  transport: 'streamable-http',
  url: 'http://localhost:3000/mcp',
  headers: {},
}

/**
 * The projection the 0.2.2 line's `schemas()` returns: name, description, and
 * parameters (the panel only consumes the first two).
 */
const LEGACY_SCHEMAS = [
  { name: 'mcp__web__search', description: 'Search the web', parameters: { type: 'object' } },
  { name: 'mcp__web__fetch', description: 'Fetch one page', parameters: { type: 'object' } },
  { name: 'list_mcp_resources', description: 'List resources', parameters: { type: 'object' } },
  { name: 'list_mcp_resource_templates', description: 'List templates', parameters: { type: 'object' } },
  { name: 'read_mcp_resource', description: 'Read a resource', parameters: { type: 'object' } },
  // Foreign (non-MCP) registrations are simply not part of any server group.
  { name: 'file_read', description: 'Not an MCP tool', parameters: { type: 'object' } },
]

/** One mounted plugin over a hand-written `tools` face. */
interface ToolsHarness {
  readonly ctx: Context
  readonly service: McpPanelService
  readonly agent: ReturnType<typeof makeAgent>
}

/**
 * Mount the REAL plugin with the REAL commands service but a fake tool
 * registry face, then return the panel service.
 *
 * @param tools - the structural `ctx.tools` face under test.
 * @param entries - fake loader rows (one configured mcp-client row by default).
 * @returns the mounted context, service, and an agent for command execution.
 */
async function mountWithTools(tools: unknown, entries: FakeEntry[] = [mcpRow('mcp-web', WEB_CONFIG)]): Promise<ToolsHarness> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  await ctx.plugin(PersistedSessionDataService)
  const session = createLiveSession(ctx, SessionId('dsh-mcp-panel-legacy-tools'))
  await ctx.plugin(CommandRuntime)
  ctx.provide('tools', tools as never)
  ctx.provide('mcpResources', { register: () => () => undefined } as never)
  ctx.provide('loader', {
    entries: function* (): IterableIterator<FakeEntry> {
      for (const entry of entries) yield entry
    },
  } as never)
  const plugin = await import('../src/index.ts')
  await ctx.plugin(plugin as unknown as import('@deepseek-ai/cordis').Plugin, {})
  const service = ctx.get('mcpPanel') as McpPanelService
  return { ctx, service, agent: makeAgent(session) }
}

/** Extract the renderer text from a command result. */
function text(result: unknown): string {
  return (result as { result?: { text?: string }; text?: string }).result?.text ?? (result as { text?: string }).text ?? ''
}

describe('host-line tool registry compatibility (#68)', () => {
  it('adapts schemas() when getAll() is absent (the 0.2.2 host line)', async () => {
    const reads: string[] = []
    const { service } = await mountWithTools({
      schemas: () => {
        reads.push('schemas')
        return LEGACY_SCHEMAS
      },
    })
    const snapshot = service.status()
    expect(reads).toEqual(['schemas'])
    expect(snapshot.servers).toHaveLength(1)
    const web = snapshot.servers[0]!
    expect(web.serverName).toBe('web')
    expect(web.toolCount).toBe(2)
    expect(web.tools.map(tool => tool.name)).toEqual(['mcp__web__fetch', 'mcp__web__search'])
    expect(web.tools.map(tool => tool.description)).toEqual(['Fetch one page', 'Search the web'])
    // Resource capability detection reads the same adapted list.
    expect(snapshot.capabilities.resources.available).toBe(true)
  })

  it('feeds the /mcp list command from the schemas() fallback instead of throwing', async () => {
    const { ctx, agent } = await mountWithTools({ schemas: () => LEGACY_SCHEMAS })
    const result = await ctx.commands.execute(agent, '/mcp', [], new AbortController().signal)
    const output = text(result)
    expect((result as { result?: { kind?: string } })?.result?.kind ?? 'success').toBe('success')
    expect(output).toContain('MCP servers (1):')
    expect(output).toContain('web [mcp-web] streamable-http http://localhost:3000/mcp | 2 tools | enabled')
    const tools = text(await ctx.commands.execute(agent, '/mcp web tools', [], new AbortController().signal))
    expect(tools).toContain('- mcp__web__search — Search the web')
  })

  it('keeps using getAll() when the current host line provides it', async () => {
    const reads: string[] = []
    const { service } = await mountWithTools({
      getAll: () => {
        reads.push('getAll')
        return [{ name: 'mcp__web__current', description: 'Current-line tool' }]
      },
      schemas: () => {
        reads.push('schemas')
        return [{ name: 'mcp__web__legacy', description: 'Fallback-only tool' }]
      },
    })
    const snapshot = service.status()
    expect(reads).toEqual(['getAll'])
    expect(snapshot.servers[0]!.toolCount).toBe(1)
    expect(snapshot.servers[0]!.tools.map(tool => tool.name)).toEqual(['mcp__web__current'])
  })

  it('reads an unknown registry face as an empty inventory instead of throwing', async () => {
    const { service } = await mountWithTools({})
    const snapshot = service.status()
    expect(snapshot.servers).toHaveLength(1)
    expect(snapshot.servers[0]!.toolCount).toBe(0)
    expect(snapshot.servers[0]!.tools).toEqual([])
    expect(snapshot.capabilities.resources.available).toBe(false)
  })
})
