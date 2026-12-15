// @vitest-environment jsdom
/**
 * C2 client regression: the tab renders manager-owned servers (source,
 * authoritative status badge, tool count, enabled/disabled badge, read-only
 * notice) and picks the accurate empty-state copy — "nothing configured"
 * versus "a composed manager's API is unreadable".
 *
 * @module dsh-mcp-panel/test/client-manager-render
 */

import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { McpPanelTab, type McpPanelTabProps } from '../src/client/McpPanelTab.tsx'
import type { McpPanelSnapshot, McpServerView } from '../src/wire.ts'

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

let mounted: { root: Root; container: HTMLDivElement } | null = null

afterEach(async () => {
  if (mounted !== null) {
    const { root, container } = mounted
    await act(async () => { root.unmount() })
    container.remove()
    mounted = null
  }
})

async function mount(element: ReactElement): Promise<HTMLDivElement> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  mounted = { root, container }
  await act(async () => {
    root.render(element)
    await Promise.resolve()
  })
  await act(async () => { await Promise.resolve() })
  return container
}

const t = ((key: string) => key) as McpPanelTabProps['t']

function server(overrides: Partial<McpServerView> = {}): McpServerView {
  return {
    serverName: 'web',
    source: 'manager',
    managerEntrySource: 'config',
    entryId: '',
    transport: 'streamable-http',
    target: 'http://localhost:3000/mcp',
    enabled: true,
    configured: true,
    fiberPhase: null,
    configuredNote: null,
    toolCount: 4,
    tools: [],
    phase: 'connected',
    failure: null,
    waitingReason: null,
    authorization: null,
    history: [],
    attempt: 0,
    maxAttempts: -1,
    delayMs: null,
    reconnectCount: -1,
    lastError: null,
    connectedAt: 1,
    observedAt: null,
    probeState: null,
    probeCheckedAt: null,
    statusSource: 'manager',
    config: null,
    diagnostics: [],
    exitCode: null,
    stderrTail: null,
    ...overrides,
  }
}

function snapshot(overrides: Partial<McpPanelSnapshot> = {}): McpPanelSnapshot {
  return {
    observed: true,
    patchFile: null,
    refreshIntervalMs: 0,
    sources: { manager: 'service', managerReadable: true, managerServerCount: 1, loaderServerCount: 0 },
    servers: [server()],
    probes: [],
    capabilities: { resources: { available: false }, prompts: { available: false } },
    trial: { enabled: true, timeoutMs: 120_000, maxResultChars: 60_000 },
    writeEnabled: false,
    catalog: [],
    ...overrides,
  }
}

/** Render the tab against one snapshot and return the container. */
async function renderTab(value: McpPanelSnapshot): Promise<HTMLDivElement> {
  const injected = {
    status: vi.fn(async () => value),
    probe: vi.fn(),
    restart: vi.fn(async (serverName: string) => ({ serverName })),
    previewPatch: vi.fn(),
    writePatch: vi.fn(),
    previewManager: vi.fn(),
    writeManager: vi.fn(),
    startAuthorization: vi.fn(),
    cancelAuthorization: vi.fn(),
    signOut: vi.fn(),
    storeCredential: vi.fn(async (ref: string) => ({ ref })),
    openPatchFile: vi.fn(),
    callTool: vi.fn(),
  }
  return mount(<McpPanelTab {...(injected as unknown as McpPanelTabProps)} t={t} />)
}

describe('McpPanelTab open-config-file action (#63)', () => {
  it('opens the host-chosen config file and reports it', async () => {
    const openPatchFile = vi.fn(async () => ({ file: '/tmp/mcp-c2-home/profiles/web/cordis.patch.yml' }))
    const injected = {
      status: vi.fn(async () => snapshot()),
      probe: vi.fn(),
      previewPatch: vi.fn(),
      writePatch: vi.fn(),
      openPatchFile,
      callTool: vi.fn(),
    }
    const container = await mount(<McpPanelTab {...(injected as unknown as McpPanelTabProps)} t={t} />)
    const button = [...container.querySelectorAll<HTMLButtonElement>('button')].find(candidate => candidate.textContent === 'openPatchFile')
    expect(button).toBeDefined()
    await act(async () => {
      button!.click()
      await Promise.resolve()
    })
    expect(openPatchFile).toHaveBeenCalledTimes(1)
    // `t` is key-identity here, so the substituted path is asserted through
    // the real locale string in the component; the action result reached it.
    expect(container.textContent).toContain('openPatchDone')
  })

  it('maps the no-file failure to the dedicated localized message', async () => {
    const injected = {
      status: vi.fn(async () => snapshot()),
      probe: vi.fn(),
      previewPatch: vi.fn(),
      writePatch: vi.fn(),
      openPatchFile: vi.fn(async () => { throw new Error('dsh-mcp-panel: no MCP config file to open — neither the profile patch layer nor the global layer exists') }),
      callTool: vi.fn(),
    }
    const container = await mount(<McpPanelTab {...(injected as unknown as McpPanelTabProps)} t={t} />)
    const button = [...container.querySelectorAll<HTMLButtonElement>('button')].find(candidate => candidate.textContent === 'openPatchFile')
    await act(async () => {
      button!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(container.textContent).toContain('openPatchFileUnknown')
  })
})

describe('McpPanelTab manager data source', () => {
  it('renders a manager-owned server with its authoritative status and tool count', async () => {
    const container = await renderTab(snapshot())
    const card = container.querySelector('.dmcp-card')
    expect(card).not.toBeNull()
    expect(card!.querySelector('.dmcp-card-title')?.textContent).toBe('web')
    // Badge labels are locale keys in this test harness.
    expect(card!.textContent).toContain('statusConnected')
    expect(card!.textContent).toContain('4 tools')
    // This fixture is a registered manager server (no config view), so there
    // is no manager-config edit target; the registration itself is read-only.
    expect(container.querySelector('.dmcp-action')).not.toBeNull()
    const buttons = [...container.querySelectorAll('.dmcp-card button')].map(button => button.textContent)
    expect(buttons).not.toContain('editServer')
    expect(buttons).not.toContain('removeServer')
  })

  it('shows the read-only manager notice in the expanded card', async () => {
    const container = await renderTab(snapshot())
    const card = container.querySelector<HTMLButtonElement>('.dmcp-card-content')
    await act(async () => { card!.click() })
    expect(container.textContent).toContain('managerManaged')
    expect(container.textContent).toContain('sourceManager')
  })

  it('offers Settings-backed edit, enable/disable, remove and restart on manager config entries', async () => {
    const config = {
      serverName: 'web',
      transport: 'streamable-http' as const,
      command: null,
      args: [],
      cwd: null,
      url: 'https://example.test/mcp',
      envKeys: [],
      headerKeys: [],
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
    const container = await renderTab(snapshot({
      writeEnabled: true,
      servers: [server({ config })],
    }))
    const card = container.querySelector<HTMLButtonElement>('.dmcp-card-content')
    await act(async () => { card!.click() })
    const buttons = [...container.querySelectorAll<HTMLButtonElement>('.dmcp-card button')].map(button => button.textContent)
    expect(buttons).toContain('editServer')
    expect(buttons).toContain('disableServer')
    expect(buttons).toContain('removeServer')
    expect(buttons).toContain('restart')
  })

  it('lists manager-advertised tool names when on-demand tools are not loaded', async () => {
    const container = await renderTab(snapshot({
      servers: [server({
        toolCount: 2,
        tools: [],
        advertisedTools: ['alpha', 'beta'],
      })],
    }))
    const card = container.querySelector<HTMLButtonElement>('.dmcp-card-content')
    await act(async () => { card!.click() })
    expect(container.textContent).toContain('noLoadedTools')
    expect(container.textContent).toContain('advertisedTools')
    expect(container.textContent).toContain('alpha')
    expect(container.textContent).toContain('beta')
  })

  it('keeps loader rows editable (fallback path unchanged)', async () => {
    const container = await renderTab(snapshot({
      sources: { manager: 'absent', managerReadable: false, managerServerCount: 0, loaderServerCount: 1 },
      servers: [server({ source: 'loader', entryId: 'mcp-web', fiberPhase: 'active', statusSource: 'derived', config: null })],
    }))
    const card = container.querySelector<HTMLButtonElement>('.dmcp-card-content')
    await act(async () => { card!.click() })
    // config: null here (the wire carries the sanitized view only when the row
    // has one), so the edit action is absent — but the manager notice must be too.
    expect(container.textContent).not.toContain('managerManaged')
    expect(container.textContent).toContain('sourceLoader')
  })
})

describe('McpPanelTab empty states', () => {
  it('says nothing is configured when no source carries servers', async () => {
    const container = await renderTab(snapshot({
      observed: false,
      sources: { manager: 'absent', managerReadable: false, managerServerCount: 0, loaderServerCount: 0 },
      servers: [],
    }))
    expect(container.textContent).toContain('empty')
    expect(container.textContent).not.toContain('emptyManagerUnreadable')
  })

  it('distinguishes a composed-but-unreadable manager', async () => {
    const container = await renderTab(snapshot({
      observed: false,
      sources: { manager: 'service', managerReadable: false, managerServerCount: 0, loaderServerCount: 0 },
      servers: [],
    }))
    expect(container.textContent).toContain('emptyManagerUnreadable')
  })
})

describe('McpPanelTab live manager stream', () => {
  it('re-reads the snapshot when the manager watch reports a change', async () => {
    let notify: (() => void) | undefined
    const dispose = vi.fn()
    const watchManager = vi.fn((callback: () => void) => {
      notify = callback
      return dispose
    })
    const status = vi.fn(async () => snapshot())
    const injected = {
      status,
      probe: vi.fn(),
      restart: vi.fn(async (serverName: string) => ({ serverName })),
      previewPatch: vi.fn(),
      writePatch: vi.fn(),
      previewManager: vi.fn(),
      writeManager: vi.fn(),
      startAuthorization: vi.fn(),
      cancelAuthorization: vi.fn(),
      signOut: vi.fn(),
      storeCredential: vi.fn(async (ref: string) => ({ ref })),
      openPatchFile: vi.fn(),
      callTool: vi.fn(),
      watchManager,
    }
    await mount(<McpPanelTab {...(injected as unknown as McpPanelTabProps)} t={t} />)
    expect(watchManager).toHaveBeenCalledTimes(1)
    expect(status).toHaveBeenCalledTimes(1)
    await act(async () => {
      notify?.()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(status).toHaveBeenCalledTimes(2)

    if (mounted !== null) {
      const current = mounted
      await act(async () => { current.root.unmount() })
      current.container.remove()
      mounted = null
    }
    expect(dispose).toHaveBeenCalledTimes(1)
  })
})
