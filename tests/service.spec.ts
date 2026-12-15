/**
 * Host service tests: the panel probe action (transport gating, jobs gating,
 * unowned job start), the probe-record cap, and passive-probe state
 * aggregation. No network — the fetch path is covered in `probe.spec.ts`.
 *
 * @module dsh-mcp-panel/test/service.spec
 */

import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { mcpRow, mountHarness, nestedMcpRow } from './harness.ts'
import { resolveConfig } from '../src/config.ts'

const HTTP_CONFIG = {
  serverName: 'web',
  transport: 'streamable-http',
  url: 'http://localhost:3000/mcp',
  headers: { Authorization: 'Bearer secret-header' },
}

const STDIO_CONFIG = {
  serverName: 'cli',
  transport: 'stdio',
  command: 'node',
  args: ['server.js'],
}

function fakeJobs(startImpl?: (spec: { kind: string; label: string; owner?: unknown; run: () => unknown }) => string) {
  const started: Array<{ kind: string; label: string; owner: unknown }> = []
  return {
    started,
    attachController: () => () => undefined,
    start: (spec: { kind: string; label: string; owner?: unknown; run: () => unknown }) => {
      started.push({ kind: spec.kind, label: spec.label, owner: spec.owner })
      return startImpl?.(spec) ?? 'mcp-probe-1'
    },
    list: () => [],
  }
}

describe('McpPanelService.probe', () => {
  it('starts an unowned panel-only probe job for a streamable-http server', async () => {
    const jobs = fakeJobs()
    const harness = await mountHarness([mcpRow('mcp-web', HTTP_CONFIG)], {}, jobs as never)
    const result = harness.service.probe('web')
    expect(result.jobId).toBe('mcp-probe-1')
    expect(result.note).toContain('panel-only')
    expect(jobs.started).toEqual([{ kind: 'mcp-probe', label: 'mcp_probe web', owner: undefined }])
  })

  it('starts an unowned panel-only probe job for a stdio server', async () => {
    const jobs = fakeJobs()
    const harness = await mountHarness([mcpRow('mcp-cli', STDIO_CONFIG)], {}, jobs as never)
    const result = harness.service.probe('cli')
    expect(result.jobId).toBe('mcp-probe-1')
    expect(result.note).toContain('panel-only')
    expect(jobs.started).toEqual([{ kind: 'mcp-probe', label: 'mcp_probe cli', owner: undefined }])
  })

  it('rejects unknown names', async () => {
    const harness = await mountHarness([mcpRow('mcp-cli', STDIO_CONFIG)], {}, fakeJobs() as never)
    expect(() => harness.service.probe('missing')).toThrow('not a configured MCP server (manager-owned, streamable-http, or stdio)')
  })

  it('fails loudly when no job registry is composed', async () => {
    const harness = await mountHarness([mcpRow('mcp-web', HTTP_CONFIG)])
    expect(() => harness.service.probe('web')).toThrow('ctx.jobs is not composed')
  })

  it('targets nested rows by the bare options.id, not the group-composed entry.id', async () => {
    // A nested row without an explicit serverName falls back to
    // `entry:<options.id>` in the snapshot; the probe lookup must use the
    // same namespace or the panel's own probe action cannot find the row.
    const nestedConfig = { transport: 'streamable-http', url: 'http://localhost:3000/mcp' }
    const jobs = fakeJobs()
    const harness = await mountHarness([nestedMcpRow('include', 'mcp-web', nestedConfig)], {}, jobs as never)
    expect(harness.service.status().servers[0]?.serverName).toBe('entry:mcp-web')
    const result = harness.service.probe('entry:mcp-web')
    expect(result.jobId).toBe('mcp-probe-1')
  })
})

describe('upstream observation', () => {
  const CONNECTING_2 = { serverName: 'web', phase: 'connecting', attempt: 2, maxAttempts: 5, toolCount: 0 } as const

  it('stores valid payloads and flips statusSource to upstream-event', async () => {
    const harness = await mountHarness([mcpRow('mcp-web', HTTP_CONFIG)])
    harness.service.observe({ ...CONNECTING_2 })
    const view = harness.service.status().servers[0]!
    expect(view.phase).toBe('connecting')
    expect(view.attempt).toBe(2)
    expect(view.statusSource).toBe('upstream-event')
  })

  it('drops payloads the wire codec would reject instead of poisoning the snapshot', async () => {
    const harness = await mountHarness([mcpRow('mcp-web', HTTP_CONFIG)])
    harness.service.observe({ ...CONNECTING_2, phase: 'haunted' } as never)
    harness.service.observe({ ...CONNECTING_2, attempt: Number.NaN } as never)
    harness.service.observe({ ...CONNECTING_2, maxAttempts: 'lots' } as never)
    harness.service.observe({ ...CONNECTING_2, serverName: 42 } as never)
    harness.service.observe(null as never)
    const view = harness.service.status().servers[0]!
    expect(view.statusSource).toBe('derived')
    expect(view.phase).toBe('unknown')
  })

  it('bounds untrusted error and stderrTail strings before exposing them', async () => {
    const harness = await mountHarness([mcpRow('mcp-web', HTTP_CONFIG)])
    harness.service.observe({
      ...CONNECTING_2,
      phase: 'waiting',
      error: 'E'.repeat(50_000),
      stderrTail: 'S'.repeat(50_000),
    } as never)
    const view = harness.service.status().servers[0]!
    expect(view.lastError?.length).toBeLessThanOrEqual(2_048)
    expect(view.stderrTail?.length).toBeLessThanOrEqual(8_192)
  })

  it('counts each reconnect attempt once, ignoring re-observations of the same payload', async () => {
    const harness = await mountHarness([mcpRow('mcp-web', HTTP_CONFIG)])
    harness.service.observe({ ...CONNECTING_2 })
    harness.service.observe({ ...CONNECTING_2 })
    expect(harness.service.status().servers[0]!.reconnectCount).toBe(1)
    harness.service.observe({ ...CONNECTING_2, attempt: 3 })
    expect(harness.service.status().servers[0]!.reconnectCount).toBe(2)
  })

  it('resets the reconnect counter after a recovery so the next outage counts from attempt 1', async () => {
    const harness = await mountHarness([mcpRow('mcp-web', HTTP_CONFIG)])
    harness.service.observe({ ...CONNECTING_2 })
    harness.service.observe({ ...CONNECTING_2, attempt: 3 })
    expect(harness.service.status().servers[0]!.reconnectCount).toBe(2)
    harness.service.observe({ serverName: 'web', phase: 'connected', attempt: 0, maxAttempts: 5, toolCount: 1 })
    harness.service.observe({ ...CONNECTING_2, attempt: 1 })
    expect(harness.service.status().servers[0]!.reconnectCount).toBe(3)
    // The stale waiting payload of the previous outage does not re-arm a
    // double count on re-observation.
    harness.service.observe({ ...CONNECTING_2, attempt: 1, phase: 'waiting' })
    expect(harness.service.status().servers[0]!.reconnectCount).toBe(3)
  })
})

describe('probe record cap', () => {
  it('keeps only the newest maxProbes records', async () => {
    const probes = Array.from({ length: 15 }, (_value, index) => ({
      id: `mcp-probe-${index + 1}`,
      kind: 'mcp-probe',
      label: `mcp_probe web ${index + 1}`,
      status: 'completed',
      startedAt: index + 1,
      finishedAt: index + 2,
      detail: `ok ${index + 1}`,
    }))
    const jobs = {
      attachController: () => () => undefined,
      start: () => 'mcp-probe-1',
      list: () => probes,
    }
    const harness = await mountHarness([mcpRow('mcp-web', HTTP_CONFIG)], { maxProbes: 5 }, jobs as never)
    const snapshot = harness.service.status()
    expect(snapshot.probes).toHaveLength(5)
    // Newest first: the reversed list keeps the highest ids.
    expect(snapshot.probes[0]!.id).toBe('mcp-probe-15')
    expect(snapshot.probes[4]!.id).toBe('mcp-probe-11')
  })

  it('maps job states outside the panel vocabulary to unknown instead of failing the codec', async () => {
    const jobs = {
      attachController: () => () => undefined,
      start: () => 'mcp-probe-1',
      list: () => [{
        id: 'mcp-probe-1',
        kind: 'mcp-probe',
        label: 'mcp_probe web',
        status: 'queued', // a future job-registry state this panel does not know
        startedAt: 1,
        finishedAt: null,
        detail: 'queued…',
      }],
    }
    const harness = await mountHarness([mcpRow('mcp-web', HTTP_CONFIG)], {}, jobs as never)
    expect(harness.service.status().probes[0]!.status).toBe('unknown')
  })
})

describe('config bounds', () => {
  it('rejects out-of-range values loudly', () => {
    expect(() => resolveConfig({ maxProbes: 0 })).toThrow('maxProbes')
    expect(() => resolveConfig({ refreshIntervalMs: -1 })).toThrow('refreshIntervalMs')
    expect(() => resolveConfig({ passiveProbeIntervalMs: 100 })).toThrow('passiveProbeIntervalMs')
    expect(() => resolveConfig({ outputLanguage: 'fr' as never })).toThrow('outputLanguage')
    expect(() => resolveConfig({ trialTimeoutMs: 0 })).toThrow('trialTimeoutMs')
    expect(() => resolveConfig({ trialMaxResultChars: 10 })).toThrow('trialMaxResultChars')
    expect(() => resolveConfig({ backupCount: 0 })).toThrow('backupCount')
    expect(() => resolveConfig({ writeEnabled: 'yes' as never })).toThrow('writeEnabled')
    expect(() => resolveConfig({ allowUnattendedWrites: 'yes' as never })).toThrow('allowUnattendedWrites')
    expect(() => resolveConfig({ trialEnabled: 1 as never })).toThrow('trialEnabled')
  })

  it('defaults the passive probe loop off and profile writes off', () => {
    expect(resolveConfig(undefined)).toMatchObject({
      passiveProbeEnabled: false,
      outputLanguage: 'en',
      trialEnabled: true,
      trialTimeoutMs: 120_000,
      trialMaxResultChars: 60_000,
      writeEnabled: false,
      allowUnattendedWrites: false,
      backupCount: 5,
    })
  })

  it('accepts every documented output language', () => {
    expect(resolveConfig({ outputLanguage: 'es' }).outputLanguage).toBe('es')
    expect(resolveConfig({ outputLanguage: 'pt' }).outputLanguage).toBe('pt')
    expect(resolveConfig({ outputLanguage: 'hi' }).outputLanguage).toBe('hi')
  })
})

describe('console actions', () => {
  it('previewPatch renders a fragment without touching any file', async () => {
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)])
    const preview = harness.service.previewPatch(JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    }))
    expect(preview.ops).toBe(1)
    expect(preview.fragment).toContain('- insert:')
    expect(preview.fragment).toContain("name: '@deepseek-ai/dsh-mcp-client'")
    expect(preview.token).toMatch(/^wpt_/u)
    expect(preview.tokenExpiresAt).toBeGreaterThan(Date.now())
  })

  it('previewPatch masks preserved raw env/header values and still writes them host-side', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([
      mcpRow('mcp-cli', {
        serverName: 'cli',
        transport: 'stdio',
        command: 'node',
        args: ['server.js'],
        env: { KEEP: 'raw-secret-env' },
      }),
      mcpRow('mcp-web', HTTP_CONFIG),
      mcpRow('mcp-keyed', {
        serverName: 'keyed',
        transport: 'streamable-http',
        url: 'http://localhost:3000/mcp?token=SECRET-URL',
      }),
    ], { writeEnabled: true, allowUnattendedWrites: true, writeVerifyEnabled: false })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir

    const envOp = JSON.stringify({
      kind: 'edit',
      entryId: 'mcp-cli',
      config: {
        serverName: 'cli',
        transport: 'stdio',
        command: 'node',
        args: ['server.js'],
        keepEnv: ['KEEP'],
      },
    })
    const envPreview = harness.service.previewPatch(envOp)
    expect(envPreview.fragment).toContain("KEEP: '***'")
    expect(envPreview.fragment).not.toContain('raw-secret-env')
    const envWrite = await harness.service.writePatch(envOp, envPreview.token, undefined)
    expect(await readFile(envWrite.file, 'utf8')).toContain('raw-secret-env')

    const headerPreview = harness.service.previewPatch(JSON.stringify({
      kind: 'edit',
      entryId: 'mcp-web',
      config: {
        serverName: 'web',
        transport: 'streamable-http',
        url: 'http://localhost:3000/mcp',
        keepHeaders: ['Authorization'],
      },
    }))
    expect(headerPreview.fragment).toContain("Authorization: '***'")
    expect(headerPreview.fragment).not.toContain('Bearer secret-header')

    const urlPreview = harness.service.previewPatch(JSON.stringify({
      kind: 'edit',
      entryId: 'mcp-keyed',
      config: {
        serverName: 'keyed',
        transport: 'streamable-http',
        url: 'http://localhost:3000/mcp?token=***',
      },
    }))
    expect(urlPreview.fragment).toContain('token=***')
    expect(urlPreview.fragment).not.toContain('SECRET-URL')
  })

  it('rejects invalid operations before anything is written', async () => {
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)])
    expect(() => harness.service.previewPatch(JSON.stringify({ kind: 'frobnicate' }))).toThrow('invalid patch operation')
    expect(() => harness.service.previewPatch('not-json')).toThrow('not valid JSON')
  })

  it('writePatch appends with a backup under the explicit unattended opt-in', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], {
      writeEnabled: true,
      allowUnattendedWrites: true,
      writeVerifyEnabled: false,
    })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    const result = await harness.service.writePatch(opJson, token, undefined)
    expect(result.approvalPath).toBe('unattended-write')
    expect(result.file).toBe(join(dir, 'cordis.patch.yml'))
    expect(result.backupPath.startsWith(`${result.file}.bak-`)).toBe(true)
    const content = await readFile(result.file, 'utf8')
    expect(content).toContain('serverName: new')
  })

  it('writePatch refuses by default even when handed a valid preview token', async () => {
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)])
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    await expect(harness.service.writePatch(opJson, token, undefined)).rejects.toThrow('writeEnabled: false')
  })

  it('writePatch fails closed without a profile path', async () => {
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], {
      writeEnabled: true,
      allowUnattendedWrites: true,
      writeVerifyEnabled: false,
    })
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    await expect(harness.service.writePatch(opJson, token, undefined)).rejects.toThrow('patch path is unknown')
  })

  it('writePatch refuses unattended writes unless allowUnattendedWrites is enabled', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], {
      writeEnabled: true,
      writeVerifyEnabled: false,
    })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    await expect(harness.service.writePatch(opJson, token, undefined)).rejects.toThrow('allowUnattendedWrites')
    await expect(readFile(join(dir, 'cordis.patch.yml'), 'utf8')).rejects.toThrow()
  })

  it('writePatch honors the writeEnabled kill switch', async () => {
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], { writeEnabled: false })
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    await expect(harness.service.writePatch(opJson, token, undefined)).rejects.toThrow('writeEnabled')
  })

  it('routes the write through ctx.approval when the agent is running a turn', async () => {
    const asked: Array<{ toolName: string; agent: unknown }> = []
    const approval = { request: async (req: { toolName: string; agent: unknown }) => { asked.push(req); return 'allowed-once' } }
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], { writeEnabled: true, writeVerifyEnabled: false })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    harness.ctx.provide('approval', approval as never)
    const running = { status: 'running' }
    harness.ctx.provide('agents', {
      get: (id: string) => id === 's1' ? running : undefined,
    } as never)
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    const result = await harness.service.writePatch(opJson, token, 's1')
    expect(result.approvalPath).toBe('harness-approval')
    expect(asked).toEqual([{
      toolName: 'mcp-panel/writePatch',
      reason: 'append a dsh-mcp-panel operation (add) to the profile patch layer',
      agent: running,
    }])
  })

  it('does not ask for approval when the agent is idle: the explicit unattended opt-in is the channel', async () => {
    const asked: unknown[] = []
    const approval = { request: async (req: unknown) => { asked.push(req); return 'allowed-once' } }
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], {
      writeEnabled: true,
      allowUnattendedWrites: true,
      writeVerifyEnabled: false,
    })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    harness.ctx.provide('approval', approval as never)
    harness.ctx.provide('agents', { get: (id: string) => id === 's1' ? { status: 'idle' } : undefined } as never)
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    const result = await harness.service.writePatch(opJson, token, 's1')
    expect(asked).toHaveLength(0)
    expect(result.approvalPath).toBe('unattended-write')
  })

  it('asks nobody when no agent is bound to the session (no turn to attribute)', async () => {
    const asked: unknown[] = []
    const approval = { request: async (req: unknown) => { asked.push(req); return 'allowed-once' } }
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], {
      writeEnabled: true,
      allowUnattendedWrites: true,
      writeVerifyEnabled: false,
    })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    harness.ctx.provide('approval', approval as never)
    harness.ctx.provide('agents', { get: () => undefined } as never)
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    const result = await harness.service.writePatch(opJson, token, 's1')
    expect(result.approvalPath).toBe('unattended-write')
    expect(asked).toHaveLength(0)
  })

  it('a rejected agent approval denies the write', async () => {
    const approval = { request: async () => 'rejected' }
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], { writeEnabled: true, writeVerifyEnabled: false })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    harness.ctx.provide('approval', approval as never)
    harness.ctx.provide('agents', { get: () => ({ status: 'running' }) } as never)
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    await expect(harness.service.writePatch(opJson, token, 's1')).rejects.toThrow('rejected')
  })

  it('a running agent with no approval seam fails closed', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], { writeEnabled: true, writeVerifyEnabled: false })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    harness.ctx.provide('agents', { get: () => ({ status: 'running' }) } as never)
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    await expect(harness.service.writePatch(opJson, token, 's1')).rejects.toThrow('no approval channel is composed')
  })

  it('refuses unknown, mismatched, and reused preview tokens', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], {
      writeEnabled: true,
      allowUnattendedWrites: true,
      writeVerifyEnabled: false,
    })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    const opA = JSON.stringify({ kind: 'add', config: { serverName: 'a', transport: 'stdio', command: 'node' } })
    const opB = JSON.stringify({ kind: 'add', config: { serverName: 'b', transport: 'stdio', command: 'node' } })
    const previewA = harness.service.previewPatch(opA)
    await expect(harness.service.writePatch(opA, 'wpt_not-a-real-token', undefined))
      .rejects.toThrow('unknown or was already used')
    await expect(harness.service.writePatch(opB, previewA.token, undefined))
      .rejects.toThrow('does not match this operation')
    // The mismatch does not burn the token: the reviewed operation still writes once.
    await harness.service.writePatch(opA, previewA.token, undefined)
    await expect(harness.service.writePatch(opA, previewA.token, undefined))
      .rejects.toThrow('unknown or was already used')
  })

  it('logs a structured audit record before the fragment lands', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const harness = await mountHarness([mcpRow('mcp-github', STDIO_CONFIG)], {
      writeEnabled: true,
      allowUnattendedWrites: true,
      writeVerifyEnabled: false,
    })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    const records: Array<Record<string, unknown>> = []
    harness.ctx.logger.exporter({
      export: (message) => {
        if (message.name !== 'dsh-mcp-panel') return
        const [format, record] = message.args as [unknown, unknown]
        if (format === 'profile write audit %o' && typeof record === 'object' && record !== null) {
          records.push(record as Record<string, unknown>)
        }
      },
    })
    const opJson = JSON.stringify({
      kind: 'add',
      config: { serverName: 'new', transport: 'stdio', command: 'node' },
    })
    const { token } = harness.service.previewPatch(opJson)
    const result = await harness.service.writePatch(opJson, token, undefined)
    expect(records).toHaveLength(1)
    expect(records[0]).toMatchObject({
      event: 'mcp-panel.profile-write',
      file: result.file,
      backupPath: result.backupPath,
      op: 'add',
      entryId: 'mcp-new',
      approvalPath: 'unattended-write',
      sessionId: null,
    })
    expect(records[0]!['tokenId']).toMatch(/^wti_/u)
    expect(typeof records[0]!['at']).toBe('string')
    expect(JSON.stringify(records[0])).not.toContain(token)
  })

  it('callTool runs a registered mcp__ tool through the registry pipeline', async () => {
    const harness = await mountHarness([mcpRow('mcp-demo', { serverName: 'demo', transport: 'stdio', command: 'node' })])
    const seen: unknown[] = []
    harness.ctx.tools.register({
      name: 'mcp__demo__echo',
      description: 'Echo',
      parameters: {},
      output: { schema: { type: 'null' }, render: () => [{ type: 'text', text: 'done' }] },
      execute: (args: unknown) => { seen.push(args); return Promise.resolve(null) },
    })
    const result = await harness.service.callTool(JSON.stringify({
      serverName: 'demo',
      toolName: 'mcp__demo__echo',
      argsJson: '{"who":"panel"}',
    }), undefined)
    expect(result.isError).toBe(false)
    expect(seen).toEqual([{ who: 'panel' }])
    expect(JSON.parse(result.resultJson)).toEqual({ value: null, content: [{ type: 'text', text: 'done' }] })
  })

  it('callTool rejects cross-server names, unknown tools, bad JSON, and disabled trials', async () => {
    const harness = await mountHarness([mcpRow('mcp-demo', { serverName: 'demo', transport: 'stdio', command: 'node' })])
    harness.ctx.tools.register({
      name: 'mcp__demo__echo',
      description: 'Echo',
      parameters: {},
      output: { schema: { type: 'null' }, render: () => [] },
      execute: () => Promise.resolve(null),
    })
    await expect(harness.service.callTool(JSON.stringify({ serverName: 'other', toolName: 'mcp__demo__echo', argsJson: '{}' }), undefined))
      .rejects.toThrow('does not belong to server')
    await expect(harness.service.callTool(JSON.stringify({ serverName: 'demo', toolName: 'mcp__demo__nope', argsJson: '{}' }), undefined))
      .rejects.toThrow('not registered')
    await expect(harness.service.callTool(JSON.stringify({ serverName: 'demo', toolName: 'mcp__demo__echo', argsJson: '{' }), undefined))
      .rejects.toThrow('not valid JSON')
    const disabled = await mountHarness([mcpRow('mcp-demo', { serverName: 'demo', transport: 'stdio', command: 'node' })], { trialEnabled: false })
    await expect(disabled.service.callTool(JSON.stringify({ serverName: 'demo', toolName: 'mcp__demo__echo', argsJson: '{}' }), undefined))
      .rejects.toThrow('trialEnabled')
  })

  it('callTool injects the server into shared resource tools and forbids conflicts', async () => {
    const harness = await mountHarness([mcpRow('mcp-demo', { serverName: 'demo', transport: 'stdio', command: 'node' })])
    const seen: unknown[] = []
    harness.ctx.tools.register({
      name: 'list_mcp_resources',
      description: 'List MCP resources',
      parameters: {},
      output: { schema: { type: 'null' }, render: () => [] },
      execute: (args: unknown) => { seen.push(args); return Promise.resolve(null) },
    })
    const result = await harness.service.callTool(JSON.stringify({
      serverName: 'demo',
      toolName: 'list_mcp_resources',
      argsJson: '{}',
    }), undefined)
    expect(result.isError).toBe(false)
    expect(seen).toEqual([{ server: 'demo' }])
    await expect(harness.service.callTool(JSON.stringify({
      serverName: 'demo',
      toolName: 'list_mcp_resources',
      argsJson: '{"server":"other"}',
    }), undefined)).rejects.toThrow('targets "demo"')
    await expect(harness.service.callTool(JSON.stringify({
      serverName: 'demo',
      toolName: 'list_mcp_resources',
      argsJson: '[]',
    }), undefined)).rejects.toThrow('JSON object argument')
  })

  it('writePatch rolls the appended fragment back when the loader never applies it', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const entries = [mcpRow('mcp-github', STDIO_CONFIG)]
    const harness = await mountHarness(entries, {
      writeEnabled: true,
      allowUnattendedWrites: true,
      writeVerifyTimeoutMs: 100,
    })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    const file = join(dir, 'cordis.patch.yml')
    const original = '# hand-written comment\n- insert:\n    - id: keep\n      name: x\n'
    await writeFile(file, original, 'utf8')
    const opJson = JSON.stringify({ kind: 'disable', entryId: 'mcp-github', serverName: 'github' })
    const { token } = harness.service.previewPatch(opJson)
    // The fake loader never re-applies the appended fragment (as if the row
    // lived in a layer a profile patch cannot reach): no false success.
    await expect(harness.service.writePatch(opJson, token, undefined))
      .rejects.toThrow(/loader did not apply.*rolled back/u)
    // The file is byte-for-byte back to its pre-write content.
    expect(await readFile(file, 'utf8')).toBe(original)
    const backups = (await readdir(dir)).filter(name => name.startsWith('cordis.patch.yml.bak-'))
    expect(backups).toHaveLength(1)
    expect(await readFile(join(dir, backups[0]!), 'utf8')).toBe(original)
  })

  it('writePatch succeeds once the loader re-applies the fragment (live reload)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-mcp-panel-service-'))
    const entries = [mcpRow('mcp-github', STDIO_CONFIG)]
    const harness = await mountHarness(entries, {
      writeEnabled: true,
      allowUnattendedWrites: true,
      writeVerifyTimeoutMs: 5_000,
    })
    ;(harness.ctx as { baseUrl?: string }).baseUrl = dir
    const opJson = JSON.stringify({ kind: 'disable', entryId: 'mcp-github', serverName: 'github' })
    const { token } = harness.service.previewPatch(opJson)
    const write = harness.service.writePatch(opJson, token, undefined)
    // Simulate the web profile's live patch reload: the loader applies the
    // override shortly after the append, so verification passes.
    setTimeout(() => { entries[0]!.disabled = true }, 0)
    const result = await write
    expect(result.approvalPath).toBe('unattended-write')
  })
})

describe('choosePatchFileToOpen', () => {
  it('returns null when no candidate layer exists', async () => {
    const { choosePatchFileToOpen } = await import('../src/service.ts')
    expect(choosePatchFileToOpen([
      { file: '/p/cordis.patch.yml', exists: false, hasMcpRows: false },
      { file: '/g/cordis.patch.yml', exists: false, hasMcpRows: false },
    ])).toBeNull()
  })

  it('prefers the layer carrying MCP declarations; the global layer wins ties', async () => {
    const { choosePatchFileToOpen } = await import('../src/service.ts')
    expect(choosePatchFileToOpen([
      { file: '/p/cordis.patch.yml', exists: true, hasMcpRows: false },
      { file: '/g/cordis.patch.yml', exists: true, hasMcpRows: true },
    ])).toBe('/g/cordis.patch.yml')
    // A manager declaration counts as an MCP row too (C2 data source).
    expect(choosePatchFileToOpen([
      { file: '/p/cordis.patch.yml', exists: true, hasMcpRows: true },
      { file: '/g/cordis.patch.yml', exists: true, hasMcpRows: true },
    ])).toBe('/g/cordis.patch.yml')
  })

  it('falls back to the first existing layer when no layer has MCP rows', async () => {
    const { choosePatchFileToOpen } = await import('../src/service.ts')
    expect(choosePatchFileToOpen([
      { file: '/p/cordis.patch.yml', exists: true, hasMcpRows: false },
      { file: '/g/cordis.patch.yml', exists: false, hasMcpRows: false },
    ])).toBe('/p/cordis.patch.yml')
  })
})
