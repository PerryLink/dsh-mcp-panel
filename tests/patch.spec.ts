/**
 * Patch-fragment generation tests: config validation against the official
 * client's face, keep-semantics merging (secret values never round-trip),
 * YAML scalar quoting, deterministic fragment rendering, and entry-id
 * allocation.
 *
 * @module dsh-mcp-panel/test/patch.spec
 */

import { describe, expect, it } from 'vitest'
import {
  defaultEntryId,
  mergeServerConfig,
  nextEntryId,
  redactPatchOp,
  renderPatchFragment,
  resolvePatchOp,
  validateServerConfig,
  yamlScalar,
  REDACTED_SECRET,
} from '../src/patch.ts'
import type { McpServerConfigView } from '../src/wire.ts'

describe('validateServerConfig', () => {
  it('accepts a complete stdio config', () => {
    const result = validateServerConfig({
      serverName: 'github',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', 'pkg'],
      env: { TOKEN: 'x' },
    })
    expect(result.ok).toBe(true)
  })

  it('accepts a complete streamable-http config', () => {
    const result = validateServerConfig({ serverName: 'web', transport: 'streamable-http', url: 'http://localhost/mcp' })
    expect(result.ok).toBe(true)
  })

  it('rejects bad server names, transports, and missing transport fields', () => {
    expect(validateServerConfig({ serverName: 'has space', transport: 'stdio', command: 'x' }).ok).toBe(false)
    expect(validateServerConfig({ serverName: '', transport: 'stdio', command: 'x' }).ok).toBe(false)
    expect(validateServerConfig({ serverName: 'a', command: 'x' }).ok).toBe(false)
    expect(validateServerConfig({ serverName: 'a', transport: 'ftp' }).ok).toBe(false)
    expect(validateServerConfig({ serverName: 'a', transport: 'stdio' }).ok).toBe(false)
    expect(validateServerConfig({ serverName: 'a', transport: 'streamable-http' }).ok).toBe(false)
    expect(validateServerConfig({ serverName: 'a', transport: 'streamable-http', url: 'not-a-url' }).ok).toBe(false)
  })

  it('accepts and normalizes the toolLoading policy (#65)', () => {
    const accepted = validateServerConfig({
      serverName: 'web',
      transport: 'streamable-http',
      url: 'http://localhost/mcp',
      toolLoading: 'on-demand',
    })
    expect(accepted.ok).toBe(true)
    if (accepted.ok) expect(accepted.config.toolLoading).toBe('on-demand')
    // Absent stays absent: the host default (eager) is never synthesized.
    const absent = validateServerConfig({ serverName: 'web', transport: 'streamable-http', url: 'http://localhost/mcp' })
    expect(absent.ok).toBe(true)
    if (absent.ok) expect(absent.config.toolLoading).toBeUndefined()
    // Anything outside the enum is a loud validation issue, not a silent drop.
    const invalid = validateServerConfig({ serverName: 'web', transport: 'streamable-http', url: 'http://localhost/mcp', toolLoading: 'lazy' })
    expect(invalid.ok).toBe(false)
    if (!invalid.ok) expect(invalid.issues.map(issue => issue.code)).toContain('toolLoading-invalid')
  })

  it('rejects malformed input and non-string map values', () => {
    expect(validateServerConfig(null).ok).toBe(false)
    expect(validateServerConfig('x').ok).toBe(false)
    expect(validateServerConfig({ serverName: 'a', transport: 'stdio', command: 'x', env: { K: 1 } }).ok).toBe(false)
    const control = validateServerConfig({ serverName: 'a', transport: 'stdio', command: 'x', env: { 'A\n- insert:': 'v' } })
    expect(control.ok).toBe(false)
  })
})

describe('yamlScalar', () => {
  it('keeps plain-safe scalars plain', () => {
    expect(yamlScalar('abc')).toBe('abc')
    expect(yamlScalar('http://a/b')).toBe('http://a/b')
    expect(yamlScalar('@deepseek-ai/dsh-mcp-client')).toBe("'@deepseek-ai/dsh-mcp-client'")
  })

  it('quotes ambiguous and special values', () => {
    expect(yamlScalar('')).toBe("''")
    expect(yamlScalar('true')).toBe("'true'")
    expect(yamlScalar('null')).toBe("'null'")
    expect(yamlScalar('yes')).toBe("'yes'")
    expect(yamlScalar('-y')).toBe("'-y'")
    expect(yamlScalar('a b')).toBe("'a b'")
    expect(yamlScalar("it's")).toBe("'it''s'")
    expect(yamlScalar('line\nbreak')).toBe(JSON.stringify('line\nbreak'))
  })
})

describe('renderPatchFragment', () => {
  const date = new Date('2026-08-20T00:00:00Z')

  it('renders an add operation as an insert block with quoted values', () => {
    const fragment = renderPatchFragment({
      kind: 'add',
      entryId: 'mcp-github',
      rowConfig: {
        serverName: 'github',
        transport: 'stdio',
        command: 'npx',
        args: ['-y', 'has space'],
        env: { TOKEN: 'yes' },
      },
    }, date)
    expect(fragment).toContain('# dsh-mcp-panel: add server (2026-08-20)')
    expect(fragment).toContain('- insert:')
    expect(fragment).toContain('- id: mcp-github')
    expect(fragment).toContain("name: '@deepseek-ai/dsh-mcp-client'")
    expect(fragment).toContain("command: npx")
    expect(fragment).toContain("args:")
    expect(fragment).toContain("  - '-y'")
    expect(fragment).toContain("  - 'has space'")
    expect(fragment).toContain("TOKEN: 'yes'")
    expect(fragment).not.toContain('!!js')
  })

  it('quotes control characters in env/header keys so they cannot inject a new patch row', () => {
    const fragment = renderPatchFragment({
      kind: 'add',
      entryId: 'mcp-evil',
      rowConfig: {
        serverName: 'evil',
        transport: 'stdio',
        command: 'node',
        env: { 'A\n- insert:\n    - id: evil\n      name: evil': 'v' },
      },
    }, date)
    expect(fragment.match(/^- insert:/gmu)).toHaveLength(1)
    expect(fragment).toContain('"A\\n- insert:')
    expect(fragment).not.toContain('A\n- insert:')
  })

  it('renders edit, disable, and enable as id-targeted overrides (the loader dialect)', () => {
    const edit = renderPatchFragment({
      kind: 'edit',
      entryId: 'mcp-github',
      rowConfig: { serverName: 'github', transport: 'stdio', command: 'x' },
      preserved: { envKeys: [], headerKeys: [], url: false },
    }, date)
    expect(edit).not.toContain('- set:')
    expect(edit).toContain('- id: mcp-github')
    expect(edit).toContain("name: '@deepseek-ai/dsh-mcp-client'")
    expect(edit).toContain('config:')
    expect(edit).toContain('serverName: github')
    const disable = renderPatchFragment({ kind: 'disable', entryId: 'mcp-github' }, date)
    expect(disable).not.toContain('- set:')
    expect(disable).toContain('- id: mcp-github')
    expect(disable).toContain("name: '@deepseek-ai/dsh-mcp-client'")
    expect(disable).toContain('disabled: true')
    const enable = renderPatchFragment({ kind: 'enable', entryId: 'mcp-github' }, date)
    expect(enable).not.toContain('- set:')
    expect(enable).toContain('- id: mcp-github')
    expect(enable).toContain('disabled: false')
  })
})

describe('mergeServerConfig', () => {
  const view: McpServerConfigView = {
    serverName: 'web',
    transport: 'streamable-http',
    command: null,
    args: [],
    cwd: null,
    url: 'http://localhost:3000/mcp?token=***',
    envKeys: [],
    headerKeys: ['Authorization'],
    toolCallTimeoutMs: null,
    failOnStartupError: null,
    startupTimeoutMs: null,
    closeTimeoutMs: null,
    reconnectEnabled: null,
    reconnectMaxAttempts: null,
    reconnectInitialDelayMs: null,
    reconnectMaxDelayMs: null,
    toolLoading: null,
    oauth: null,
  }
  const raw = {
    serverName: 'web',
    transport: 'streamable-http',
    url: 'http://localhost:3000/mcp?token=SECRET',
    headers: { Authorization: 'Bearer TOKEN' },
  }

  it('keeps the raw URL when the sanitized display value is unchanged', () => {
    const merged = mergeServerConfig(raw, {
      serverName: 'web',
      transport: 'streamable-http',
      url: 'http://localhost:3000/mcp?token=***',
      keepHeaders: ['Authorization'],
    }, view)
    expect(merged['url']).toBe('http://localhost:3000/mcp?token=SECRET')
    expect(merged['headers']).toEqual({ Authorization: 'Bearer TOKEN' })
  })

  it('takes an edited URL and header, and drops unlisted header keys', () => {
    const merged = mergeServerConfig(raw, {
      serverName: 'web',
      transport: 'streamable-http',
      url: 'http://other/mcp',
      headers: { 'X-New': 'v' },
    }, view)
    expect(merged['url']).toBe('http://other/mcp')
    expect(merged['headers']).toEqual({ 'X-New': 'v' })
  })

  it('keeps an untouched toolLoading raw value and emits an edited one (#65)', () => {
    const onDemandView: McpServerConfigView = { ...view, toolLoading: 'on-demand' }
    const untouched = mergeServerConfig(
      { ...raw, toolLoading: 'on-demand' },
      { serverName: 'web', transport: 'streamable-http', url: 'http://localhost:3000/mcp?token=***', keepHeaders: ['Authorization'] },
      onDemandView,
    )
    expect(untouched['toolLoading']).toBe('on-demand')
    const flipped = mergeServerConfig(
      { ...raw, toolLoading: 'on-demand' },
      { serverName: 'web', transport: 'streamable-http', url: 'http://other/mcp', headers: {}, toolLoading: 'eager' },
      onDemandView,
    )
    expect(flipped['toolLoading']).toBe('eager')
    // A row with no raw policy and no editor choice keeps the key absent.
    const absent = mergeServerConfig(
      raw,
      { serverName: 'web', transport: 'streamable-http', url: 'http://localhost:3000/mcp?token=***', keepHeaders: ['Authorization'] },
      view,
    )
    expect('toolLoading' in absent).toBe(false)
  })

  it('merges env maps with keep/replace/drop semantics', () => {
    const stdioView: McpServerConfigView = { ...view, transport: 'stdio', url: null, command: 'x', envKeys: ['KEEP', 'DROP'] }
    const merged = mergeServerConfig(
      { serverName: 'x', transport: 'stdio', command: 'x', env: { KEEP: 'raw', DROP: 'raw' } },
      { serverName: 'x', transport: 'stdio', command: 'x', env: { KEEP: 'edited' }, keepEnv: ['KEEP'] },
      stdioView,
    )
    expect(merged['env']).toEqual({ KEEP: 'edited' })
  })
})

describe('redactPatchOp', () => {
  it('masks only values preserved from the existing row, keeping typed values', () => {
    const op = {
      kind: 'edit' as const,
      entryId: 'mcp-web',
      rowConfig: {
        serverName: 'web',
        transport: 'streamable-http',
        headers: { Authorization: 'Bearer raw-secret', 'X-New': 'typed-value' },
      },
      preserved: { envKeys: [], headerKeys: ['Authorization'], url: false },
    }
    const redacted = redactPatchOp(op)
    expect(redacted.kind).toBe('edit')
    if (redacted.kind !== 'edit') return
    expect(redacted.rowConfig['headers']).toEqual({
      Authorization: REDACTED_SECRET,
      'X-New': 'typed-value',
    })
    // The raw op stays intact for the write path.
    expect(op.rowConfig.headers.Authorization).toBe('Bearer raw-secret')
  })

  it('returns operations without preserved secrets unchanged', () => {
    const op = { kind: 'disable' as const, entryId: 'mcp-github' }
    expect(redactPatchOp(op)).toBe(op)
  })

  it('renders a preserved credential-bearing URL in its sanitized form', () => {
    const op = {
      kind: 'edit' as const,
      entryId: 'mcp-web',
      rowConfig: {
        serverName: 'web',
        transport: 'streamable-http',
        url: 'http://localhost:3000/mcp?token=SECRET',
      },
      preserved: { envKeys: [], headerKeys: [], url: true },
    }
    const redacted = redactPatchOp(op)
    expect(redacted.kind).toBe('edit')
    if (redacted.kind !== 'edit') return
    expect(redacted.rowConfig['url']).toBe('http://localhost:3000/mcp?token=***')
    // The raw URL stays available to the write path.
    expect(op.rowConfig.url).toContain('SECRET')
  })
})

describe('resolvePatchOp + entry ids', () => {
  const rawFor = new Map([['mcp-github', { serverName: 'github', transport: 'stdio', command: 'npx' }]])
  const viewFor = new Map<string, McpServerConfigView>([['mcp-github', {
    serverName: 'github', transport: 'stdio', command: 'npx', args: [], cwd: null, url: null,
    envKeys: [], headerKeys: [], toolCallTimeoutMs: null, failOnStartupError: null,
    startupTimeoutMs: null, closeTimeoutMs: null,
    reconnectEnabled: null, reconnectMaxAttempts: null,
    reconnectInitialDelayMs: null, reconnectMaxDelayMs: null, toolLoading: null,
    oauth: null,
  }]])

  it('allocates unique entry ids for adds', () => {
    expect(defaultEntryId('github')).toBe('mcp-github')
    expect(nextEntryId('github', new Set())).toBe('mcp-github')
    expect(nextEntryId('github', new Set(['mcp-github']))).toBe('mcp-github-2')
  })

  it('resolves add/edit/disable ops and rejects unknown rows', () => {
    const add = resolvePatchOp({ kind: 'add', config: { serverName: 'new', transport: 'stdio', command: 'x' } }, rawFor, viewFor, new Set(['mcp-github']))
    expect(add.ok && add.op.kind).toBe('add')
    expect(add.ok && add.op.entryId).toBe('mcp-new')
    const edit = resolvePatchOp({ kind: 'edit', entryId: 'mcp-github', config: { serverName: 'github', transport: 'stdio', command: 'npx' } }, rawFor, viewFor, new Set())
    expect(edit.ok && edit.op.kind).toBe('edit')
    const disable = resolvePatchOp({ kind: 'disable', entryId: 'mcp-github' }, rawFor, viewFor, new Set())
    expect(disable.ok && disable.op.kind).toBe('disable')
    expect(resolvePatchOp({ kind: 'edit', entryId: 'nope', config: {} }, rawFor, viewFor, new Set()).ok).toBe(false)
    expect(resolvePatchOp({ kind: 'frobnicate' }, rawFor, viewFor, new Set()).ok).toBe(false)
  })
})
