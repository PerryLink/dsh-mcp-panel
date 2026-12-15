/**
 * Manager-native actions: observed manager transitions, restart, Settings
 * config.servers CRUD, explicit OAuth actions, and their Host-side refusal
 * boundaries.
 *
 * @module dsh-mcp-panel/test/manager-actions
 */

import { describe, expect, it, vi } from 'vitest'
import { mountHarness, moduleRow } from './harness.ts'
import { MCP_MANAGER_MODULE, readMcpManager } from '../src/manager-source.ts'
import type { McpPanelService } from '../src/service.ts'

type ServerMap = Record<string, Record<string, unknown>>

/** Apply the subset of SettingsPathOp the manager console emits. */
function applyOps(entries: ServerMap, ops: readonly { op: 'set' | 'unset'; path: readonly string[]; value?: unknown }[]): void {
  for (const op of ops) {
    if (op.path[0] !== 'servers') continue
    const name = op.path[1]
    if (name === undefined) continue
    if (op.op === 'unset') {
      delete entries[name]
      continue
    }
    if (op.path.length === 2) {
      entries[name] = op.value as Record<string, unknown>
    } else if (op.path.length === 3 && op.path[2] !== undefined) {
      entries[name] = { ...entries[name], [op.path[2]]: op.value }
    }
  }
}

/** A fake Settings service with the manager namespace and a revision counter. */
function fakeSettings(entries: ServerMap) {
  const state = { revision: 1 }
  const mutate = vi.fn(async (ns: string, ops: readonly { op: 'set' | 'unset'; path: readonly string[]; value?: unknown }[], expected?: number) => {
    expect(ns).toBe('mcp')
    if (expected !== undefined && expected !== state.revision) throw new Error('SETTINGS_CONFLICT')
    applyOps(entries, ops)
    state.revision += 1
  })
  return {
    settings: {
      describe: () => [{
        ns: 'mcp',
        revision: state.revision,
        autoGenerate: true,
        schema: {},
        value: { servers: entries },
        applies: 'live',
      }],
      mutate,
    },
    state,
    mutate,
  }
}

/** A fake manager service built over the same mutable entries map. */
function fakeManager(entries: ServerMap, overrides: Record<string, unknown> = {}) {
  return {
    config: { servers: { get: () => entries } },
    list: () => Object.entries(entries).map(([name, entry]) => ({
      name,
      configured: true,
      status: entry['enabled'] === false
        ? { state: 'disabled' as const }
        : { state: 'connected' as const, toolCount: 1, connectedAt: 1 },
    })),
    probe: vi.fn(),
    ...overrides,
  }
}

/** Build one world: manager row + manager service + Settings. */
async function world(
  entries: ServerMap,
  config: Record<string, unknown> = { writeEnabled: true, allowUnattendedWrites: true },
  managerOverrides: Record<string, unknown> = {},
  extraServices: Record<string, unknown> = {},
) {
  const settings = fakeSettings(entries)
  const manager = fakeManager(entries, managerOverrides)
  const harness = await mountHarness(
    [moduleRow('mcp', MCP_MANAGER_MODULE, { servers: entries })],
    config,
    undefined,
    { settings: settings.settings, mcpManager: manager, ...extraServices },
  )
  return { harness, settings, manager }
}

const SECRET_ENTRY = {
  transport: 'streamable-http',
  url: 'https://example.test/mcp',
  headers: { Authorization: 'Bearer raw-secret' },
  enabled: false,
}

describe('manager observation and restart', () => {
  it('counts manager status transitions on the Host event surface', async () => {
    const { harness } = await world({ web: SECRET_ENTRY })
    await harness.ctx.parallel('mcp-manager/status', 'web', { state: 'connecting', attempt: 2 })
    let view = harness.service.status().servers.find(server => server.serverName === 'web')!
    expect(view.reconnectCount).toBe(1)
    expect(view.observedAt).not.toBeNull()

    await harness.ctx.parallel('mcp-manager/status', 'web', { state: 'connected', toolCount: 1, connectedAt: Date.now() })
    await harness.ctx.parallel('mcp-manager/status', 'web', { state: 'connecting', attempt: 1 })
    view = harness.service.status().servers.find(server => server.serverName === 'web')!
    expect(view.reconnectCount).toBe(2)
    expect(view.statusSource).toBe('manager')
  })

  it('restarts a manager-owned server and refuses a Loader-only name', async () => {
    const restart = vi.fn(async () => undefined)
    const { harness } = await world({ web: SECRET_ENTRY }, { writeEnabled: false }, { restart })
    expect(await harness.service.restart('web')).toEqual({ serverName: 'web' })
    expect(restart).toHaveBeenCalledWith('web')
    await expect(harness.service.restart('legacy')).rejects.toThrow(/not a manager-owned/u)
  })

  it('exposes manager status semantics, authorization, and cleanup failures without collapsing them', async () => {
    const entries = {
      auth: { transport: 'streamable-http', url: 'https://auth.example.test/mcp', enabled: true },
      off: { transport: 'stdio', command: 'off', enabled: false },
      credentials: { transport: 'stdio', command: 'creds', enabled: true },
    }
    const manager = fakeManager(entries, {
      list: () => [
        {
          name: 'auth', configured: true, status: {
            state: 'waiting-authorization', reason: 'scope', lastError: 'scope missing',
          }, authorization: { id: 'att-1', phase: 'waiting-browser', authorizationUrl: 'https://auth.example.test/authorize', lastError: 'secret bearer x' },
        },
        { name: 'off', configured: true, status: { state: 'disabled' } },
        { name: 'credentials', configured: true, status: { state: 'waiting-credentials', lastError: 'missing CRED' } },
        { name: 'removed', configured: false, status: { state: 'failed', reason: 'cleanup', result: { closeConfirmed: false, cleanupError: 'still open' } } },
      ],
    })
    const settings = fakeSettings(entries)
    const harness = await mountHarness(
      [moduleRow('mcp', MCP_MANAGER_MODULE, { servers: entries })],
      {},
      undefined,
      { settings: settings.settings, mcpManager: manager },
    )
    const byName = new Map(harness.service.status().servers.map(server => [server.serverName, server]))
    const auth = byName.get('auth')!
    expect(auth.phase).toBe('waiting-authorization')
    expect(auth.waitingReason).toBe('scope')
    expect(auth.authorization).toMatchObject({ id: 'att-1', phase: 'waiting-browser' })
    expect(auth.authorization?.lastError).toContain('***')
    expect(byName.get('off')!.phase).toBe('disabled')
    expect(byName.get('credentials')!.phase).toBe('waiting-credentials')
    expect(byName.get('removed')!.configured).toBe(false)
    expect(byName.get('removed')!.phase).toBe('failed')
    expect(byName.get('removed')!.failure).toBe('cleanup')
  })
})

describe('manager config.servers preview and write', () => {
  it('previews a manager add without leaking env values and writes it through Settings', async () => {
    const { harness, settings } = await world({})
    const op = JSON.stringify({
      kind: 'add',
      config: {
        serverName: 'new',
        transport: 'stdio',
        command: 'node',
        env: { TOKEN: 'top-secret' },
        startupTimeoutMs: 15_000,
        toolLoading: 'on-demand',
      },
    })
    const preview = harness.service.previewManager(op)
    expect(preview.namespace).toBe('mcp')
    expect(preview.revision).toBe(1)
    expect(preview.preview).not.toContain('top-secret')
    expect(preview.token).toMatch(/^wpt_/u)
    expect(settings.mutate).not.toHaveBeenCalled()

    const result = await harness.service.writeManager(op, preview.token, preview.revision, undefined)
    expect(result.approvalPath).toBe('unattended-write')
    expect(settings.mutate).toHaveBeenCalledWith('mcp', [{
      op: 'set',
      path: ['servers', 'new'],
      value: expect.objectContaining({
        transport: 'stdio',
        command: 'node',
        env: { TOKEN: 'top-secret' },
        enabled: true,
        startupTimeoutMs: 15_000,
        toolLoading: 'on-demand',
      }),
    }], 1)
  })

  it('edits secrets and enabled state without round-tripping the raw header', async () => {
    const entries: ServerMap = { web: SECRET_ENTRY }
    const { harness, settings } = await world(entries)
    const preview = harness.service.previewManager(JSON.stringify({
      kind: 'edit',
      serverName: 'web',
      config: {
        serverName: 'web',
        transport: 'streamable-http',
        url: 'https://example.test/mcp',
        headers: {},
        keepHeaders: ['Authorization'],
        oauth: null,
      },
    }))
    expect(preview.preview).not.toContain('raw-secret')
    expect(preview.preview).toContain('***')
    await harness.service.writeManager(
      JSON.stringify({
        kind: 'edit',
        serverName: 'web',
        config: {
          serverName: 'web',
          transport: 'streamable-http',
          url: 'https://example.test/mcp',
          headers: {},
          keepHeaders: ['Authorization'],
          oauth: null,
        },
      }),
      preview.token,
      preview.revision,
      undefined,
    )
    const entry = settings.mutate.mock.calls[0]?.[1]?.[0]?.value as Record<string, unknown>
    expect(entry['headers']).toEqual({ Authorization: 'Bearer raw-secret' })
    expect(entry['enabled']).toBe(false)
  })

  it('removes and toggles entries with Settings path operations', async () => {
    const entries: ServerMap = { web: { ...SECRET_ENTRY } }
    const { harness, settings } = await world(entries)
    const off = harness.service.previewManager(JSON.stringify({ kind: 'disable', serverName: 'web' }))
    await harness.service.writeManager(
      JSON.stringify({ kind: 'disable', serverName: 'web' }),
      off.token,
      off.revision,
      undefined,
    )
    expect(settings.mutate.mock.calls[0]?.[1]).toEqual([{ op: 'set', path: ['servers', 'web', 'enabled'], value: false }])

    const remove = harness.service.previewManager(JSON.stringify({ kind: 'remove', serverName: 'web' }))
    await harness.service.writeManager(
      JSON.stringify({ kind: 'remove', serverName: 'web' }),
      remove.token,
      remove.revision,
      undefined,
    )
    expect(settings.mutate.mock.calls[1]?.[1]).toEqual([{ op: 'unset', path: ['servers', 'web'] }])
  })

  it('binds the token to the revision and refuses a duplicated server name', async () => {
    const entries: ServerMap = { web: { ...SECRET_ENTRY } }
    const { harness, settings } = await world(entries)
    expect(() => harness.service.previewManager(JSON.stringify({
      kind: 'add',
      config: { serverName: 'web', transport: 'stdio', command: 'node' },
    }))).toThrow(/already names/u)

    const op = JSON.stringify({ kind: 'remove', serverName: 'web' })
    const preview = harness.service.previewManager(op)
    await expect(harness.service.writeManager(op, preview.token, preview.revision + 1, undefined))
      .rejects.toThrow(/does not match/u)
    expect(settings.mutate).not.toHaveBeenCalled()
  })

  it('refuses manager control when Settings is not composed', async () => {
    const entries: ServerMap = { web: { ...SECRET_ENTRY } }
    const harness = await mountHarness(
      [moduleRow('mcp', MCP_MANAGER_MODULE, { servers: entries })],
      {},
      undefined,
      { mcpManager: fakeManager(entries) },
    )
    expect(() => harness.service.previewManager(JSON.stringify({ kind: 'remove', serverName: 'web' })))
      .toThrow(/ctx.settings is not composed/u)
  })
})

describe('manager OAuth actions', () => {
  it('starts, cancels, and signs out through the manager only when writes are enabled', async () => {
    const startAuthorization = vi.fn(async () => ({
      id: 'att-1',
      phase: 'waiting-browser',
      authorizationUrl: 'https://auth.example.test/authorize',
    }))
    const cancelAuthorization = vi.fn(async () => undefined)
    const signOut = vi.fn(async () => undefined)
    const entries: ServerMap = { web: SECRET_ENTRY }
    const { harness } = await world(entries, { writeEnabled: true }, {
      startAuthorization,
      cancelAuthorization,
      signOut,
    })
    expect(await harness.service.startAuthorization('web')).toMatchObject({
      id: 'att-1',
      phase: 'waiting-browser',
      authorizationUrl: 'https://auth.example.test/authorize',
    })
    expect(await harness.service.cancelAuthorization('web', 'att-1')).toEqual({ serverName: 'web' })
    expect(await harness.service.signOut('web')).toEqual({ serverName: 'web' })
    expect(startAuthorization).toHaveBeenCalledWith('web')
    expect(cancelAuthorization).toHaveBeenCalledWith('web', 'att-1')
    expect(signOut).toHaveBeenCalledWith('web')

    const off = (await world(entries, { writeEnabled: false }, { startAuthorization, cancelAuthorization, signOut })).harness
    await expect(off.service.startAuthorization('web')).rejects.toThrow(/writeEnabled is false/u)
    await expect(off.service.signOut('web')).rejects.toThrow(/writeEnabled is false/u)
    expect(await off.service.cancelAuthorization('web', 'att-1')).toEqual({ serverName: 'web' })
  })

  it('refuses non-owner Remote invocations while keeping the read snapshot available', async () => {
    const { harness } = await world({ web: { ...SECRET_ENTRY } })
    const viewer = harness.ctx.extend({
      invocation: { peer: { principal: { kind: 'share-viewer' } } },
    } as never).mcpPanel as McpPanelService
    expect(() => viewer.previewManager(JSON.stringify({ kind: 'remove', serverName: 'web' })))
      .toThrow(expect.objectContaining({ code: 'mcpPanel/owner-only' }))
    await expect(viewer.restart('web')).rejects.toThrow(expect.objectContaining({ code: 'mcpPanel/owner-only' }))
    expect(viewer.status().servers.map(server => server.serverName)).toEqual(['web'])
  })

  it('stores a credential reference through the official provider without reflecting the value', async () => {
    const set = vi.fn(async () => undefined)
    const { harness } = await world({ web: { ...SECRET_ENTRY } }, { writeEnabled: true }, {}, {
      credentials: { set },
    })
    expect(await harness.service.storeCredential('MCP_WEB_TOKEN', 's3cr3t')).toEqual({ ref: 'MCP_WEB_TOKEN' })
    expect(set).toHaveBeenCalledWith('MCP_WEB_TOKEN', 's3cr3t')
    await expect(harness.service.storeCredential('not valid', 'x')).rejects.toThrow(/POSIX identifier/u)
    await expect(harness.service.storeCredential('MCP_X', '')).rejects.toThrow(/must not be empty/u)

    const off = (await world({ web: { ...SECRET_ENTRY } }, { writeEnabled: false }, {}, { credentials: { set } })).harness
    await expect(off.service.storeCredential('MCP_X', 'x')).rejects.toThrow(/disabled/u)
    const missing = (await world({ web: { ...SECRET_ENTRY } })).harness
    await expect(missing.service.storeCredential('MCP_X', 'x')).rejects.toThrow(/credentials is not composed/u)
  })
})

describe('manager probes and exports', () => {
  it('lets the mcp_probe tool use the manager path', async () => {
    const jobs = {
      started: [] as Array<{ run: () => unknown }>,
      attachController: () => () => undefined,
      start(spec: { run: () => unknown }) {
        this.started.push(spec)
        return 'mcp-probe-1'
      },
      list: () => [],
    }
    const probe = vi.fn(async () => ({
      ok: true, serverInfo: { name: 'demo', version: '1.0.0' }, toolNames: ['echo'],
      truncated: false, durationMs: 1, closeConfirmed: true,
    }))
    const entries: ServerMap = { web: SECRET_ENTRY }
    const settings = fakeSettings(entries)
    const harness = await mountHarness(
      [moduleRow('mcp', MCP_MANAGER_MODULE, { servers: entries })],
      {},
      jobs as never,
      { settings: settings.settings, mcpManager: fakeManager(entries, { probe }) },
    )
    const tool = harness.ctx.tools.get('mcp_probe')!
    const result = await tool.execute({ server: 'web' }, { signal: new AbortController().signal } as never) as { jobId: string }
    expect(result.jobId).toBe('mcp-probe-1')
    const outcome = await (jobs.started[0]!.run() as { done: Promise<{ status: string }> }).done
    expect(outcome.status).toBe('completed')
    expect(probe).toHaveBeenCalledWith('web', expect.objectContaining({ timeoutMs: expect.any(Number) }))
    expect(harness.service.status().servers.find(server => server.serverName === 'web')?.advertisedTools).toEqual(['echo'])
  })

  it('keeps the manager read face independent of the OAuth operation surface', async () => {
    const entries: ServerMap = { web: SECRET_ENTRY }
    const settings = fakeSettings(entries)
    const harness = await mountHarness(
      [moduleRow('mcp', MCP_MANAGER_MODULE, { servers: entries })],
      {},
      undefined,
      { settings: settings.settings, mcpManager: fakeManager(entries) },
    )
    expect(readMcpManager(harness.ctx).servers.map(server => server.name)).toEqual(['web'])
  })

  it('exports manager entries and turns a manager import into add operations', async () => {
    const entries: ServerMap = { web: { ...SECRET_ENTRY } }
    const { harness } = await world(entries)
    const exported = harness.service.exportConfigs()
    const document = JSON.parse(exported) as { servers: Array<{ source: string; serverName: string }> }
    expect(document.servers).toContainEqual(expect.objectContaining({ source: 'manager', serverName: 'web' }))

    const ops = harness.service.importManagerPreview(JSON.stringify({
      schema: 'dsh-mcp-panel/mcp-config@v1',
      servers: [{
        source: 'manager',
        serverName: 'imported',
        config: { transport: 'stdio', command: 'node', enabled: false },
      }],
    }))
    expect(ops).toHaveLength(1)
    expect(JSON.parse(ops[0]!.opJson)).toMatchObject({
      kind: 'add',
      enabled: false,
      config: { serverName: 'imported', transport: 'stdio', command: 'node' },
    })
  })
})
