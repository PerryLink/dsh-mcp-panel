// @vitest-environment jsdom
/**
 * Component-level regression tests for the controlled inputs. React runs
 * state updaters during the next render, after it has nulled the synthetic
 * event's `currentTarget`; reading `event.currentTarget.value` inside a
 * functional updater therefore crashes or silently drops the keystroke. Each
 * case dispatches a real jsdom input event through React's onChange path and
 * asserts the STATE-driven render (not just the DOM value) reflects the edit.
 *
 * @module dsh-mcp-panel/test/client-inputs.spec
 */

import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { McpPanelTab, type McpPanelTabProps } from '../src/client/McpPanelTab.tsx'
import { ServerEditor, type ServerEditorActions, type ServerEditorProps } from '../src/client/ServerEditor.tsx'
import type { McpPanelSnapshot, McpServerConfigView, McpServerView } from '../src/wire.ts'

/** React 19 needs this flag for `act` outside a test renderer. */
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

/** Render one element under `act` and let effect-scheduled promises settle. */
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

/** Re-render the mounted element, exposing state that only lives in React. */
async function rerender(element: ReactElement): Promise<void> {
  if (mounted === null) throw new Error('no mounted tree')
  await act(async () => {
    mounted!.root.render(element)
    await Promise.resolve()
  })
}

/**
 * Type into a controlled input the way a user does: set the value through the
 * native prototype setter (React's value tracker does not see that write) and
 * dispatch the `input` event React maps onto `onChange`.
 */
function type(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  if (setter === undefined) throw new Error('HTMLInputElement value setter missing')
  setter.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

/** The tab copy is key-based here; the tests assert structure, not prose. */
const t = ((key: string) => key) as McpPanelTabProps['t']

function server(overrides: Partial<McpServerView> = {}): McpServerView {
  return {
    serverName: 'demo',
    source: 'loader',
    managerEntrySource: null,
    entryId: 'mcp-demo',
    transport: 'stdio',
    target: 'npx demo',
    enabled: true,
    configured: true,
    fiberPhase: 'active',
    configuredNote: null,
    toolCount: 2,
    tools: [
      { name: 'mcp__demo__echo', description: 'echo input', inputSchema: null, schemaChars: 10 },
      { name: 'mcp__demo__time', description: 'current time', inputSchema: null, schemaChars: 12 },
    ],
    phase: 'connected',
    failure: null,
    waitingReason: null,
    authorization: null,
    history: [],
    attempt: 0,
    maxAttempts: 3,
    delayMs: null,
    reconnectCount: 0,
    lastError: null,
    connectedAt: 1,
    observedAt: 1,
    probeState: null,
    probeCheckedAt: null,
    statusSource: 'upstream-event',
    config: null,
    diagnostics: [],
    exitCode: null,
    stderrTail: null,
    ...overrides,
  }
}

function snapshot(): McpPanelSnapshot {
  return {
    observed: true,
    patchFile: null,
    refreshIntervalMs: 0,
    sources: { manager: 'absent', managerReadable: false, managerServerCount: 0, loaderServerCount: 1 },
    servers: [server()],
    probes: [],
    capabilities: { resources: { available: true }, prompts: { available: false } },
    trial: { enabled: true, timeoutMs: 120_000, maxResultChars: 60_000 },
    writeEnabled: false,
    catalog: [],
  }
}

describe('McpPanelTab inputs', () => {
  it('updates the per-server tool filter from a dispatched change', async () => {
    const injected = {
      status: vi.fn(async () => snapshot()),
      probe: vi.fn(),
      previewPatch: vi.fn(),
      writePatch: vi.fn(),
      openPatchFile: vi.fn(),
      callTool: vi.fn(),
    }
    const container = await mount(
      <McpPanelTab {...(injected as unknown as McpPanelTabProps)} t={t} />,
    )
    const card = container.querySelector<HTMLButtonElement>('.dmcp-card-content')
    expect(card).not.toBeNull()
    await act(async () => { card!.click() })

    const filter = container.querySelector<HTMLInputElement>('[data-mcp-server="demo"] .dmcp-tool-filter')
    expect(filter).not.toBeNull()
    expect(container.querySelectorAll('.dmcp-tools li')).toHaveLength(2)

    await act(async () => { type(filter!, 'echo') })
    expect(filter!.value).toBe('echo')
    expect(container.querySelectorAll('.dmcp-tools li')).toHaveLength(1)

    // The updater really ran with the captured text (not just the DOM value):
    // a query matching nothing empties the filtered list.
    await act(async () => { type(filter!, 'no-such-tool') })
    expect(filter!.value).toBe('no-such-tool')
    expect(container.querySelectorAll('.dmcp-tools li')).toHaveLength(0)
  })

  it('updates the resource URI and enables the read action', async () => {
    const injected = {
      status: vi.fn(async () => snapshot()),
      probe: vi.fn(),
      previewPatch: vi.fn(),
      writePatch: vi.fn(),
      openPatchFile: vi.fn(),
      callTool: vi.fn(),
    }
    const container = await mount(
      <McpPanelTab {...(injected as unknown as McpPanelTabProps)} t={t} />,
    )
    const card = container.querySelector<HTMLButtonElement>('.dmcp-card-content')
    await act(async () => { card!.click() })

    const uri = container.querySelector<HTMLInputElement>('.dmcp-resource-uri')
    expect(uri).not.toBeNull()
    const actions = uri!.closest('.dmcp-editor-actions')
    const buttons = actions?.querySelectorAll<HTMLButtonElement>('button')
    const read = buttons?.[buttons.length - 1]
    expect(read?.disabled).toBe(true)

    await act(async () => { type(uri!, 'file:///tmp/readme.md') })
    expect(uri!.value).toBe('file:///tmp/readme.md')
    expect(read?.disabled).toBe(false)
  })
})

describe('ServerEditor map rows', () => {
  const view: McpServerConfigView = {
    serverName: 'demo',
    transport: 'stdio',
    command: 'node',
    args: [],
    cwd: null,
    url: null,
    envKeys: ['EXISTING'],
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

  function editor(): ReactElement {
    return (
      <ServerEditor
        t={t as ServerEditorProps['t']}
        view={view}
        entryId="mcp-demo"
        writeEnabled={false}
        actions={{ previewPatch: vi.fn(), writePatch: vi.fn() } as unknown as ServerEditorActions}
        onClose={vi.fn()}
        onWritten={vi.fn()}
      />
    )
  }

  it('updates an env row key from a dispatched change', async () => {
    const container = await mount(editor())
    const key = container.querySelector<HTMLInputElement>('.dmcp-map-key')
    expect(key).not.toBeNull()
    await act(async () => {
      type(key!, 'NEW')
      type(key!, 'NEW_KEY')
    })
    // The tree must survive the update (a null currentTarget would throw
    // during the queued render and unmount the editor), and a fresh render
    // must paint the state value rather than the initial blank.
    expect(key!.isConnected).toBe(true)
    expect(key!.value).toBe('NEW_KEY')
    await rerender(editor())
    expect(container.querySelector('.dmcp-map-key')).toBe(key)
    expect(key!.value).toBe('NEW_KEY')
  })

  it('submits the existing toolLoading policy in the preview operation (#65)', async () => {
    const preview = vi.fn(async (_opJson: string) => ({ fragment: 'fragment', file: null, ops: 1, token: 'token', tokenExpiresAt: 0 }))
    const container = await mount(
      <ServerEditor
        t={t as ServerEditorProps['t']}
        view={{ ...view, toolLoading: 'on-demand' }}
        entryId="mcp-demo"
        writeEnabled={false}
        actions={{ previewPatch: preview, writePatch: vi.fn() } as unknown as ServerEditorActions}
        onClose={vi.fn()}
        onWritten={vi.fn()}
      />,
    )
    const select = container.querySelector<HTMLSelectElement>('select[data-mcp-field="toolLoading"]')
    expect(select).not.toBeNull()
    expect(select!.value).toBe('on-demand')
    const buttons = [...container.querySelectorAll<HTMLButtonElement>('.dmcp-editor-actions button')]
    const generate = buttons.find(button => button.textContent === 'previewPatch')
    expect(generate).toBeDefined()
    await act(async () => {
      generate!.click()
      await Promise.resolve()
    })
    expect(preview).toHaveBeenCalledTimes(1)
    const op = JSON.parse(preview.mock.calls[0]![0]) as { kind: string; config: { toolLoading?: string } }
    expect(op.kind).toBe('edit')
    expect(op.config.toolLoading).toBe('on-demand')
  })

  it('submits a clean add operation when optional numeric fields are untouched', async () => {
    const preview = vi.fn(async (_opJson: string) => ({ fragment: 'fragment', file: null, ops: 1, token: 'token', tokenExpiresAt: 0 }))
    const container = await mount(
      <ServerEditor
        t={t as ServerEditorProps['t']}
        view={null}
        entryId=""
        writeEnabled={false}
        actions={{ previewPatch: preview, writePatch: vi.fn() } as unknown as ServerEditorActions}
        onClose={vi.fn()}
        onWritten={vi.fn()}
      />,
    )
    const inputFor = (key: string): HTMLInputElement => {
      const label = [...container.querySelectorAll('label')].find(candidate => candidate.textContent?.includes(key))
      const input = label?.querySelector('input')
      if (input === null || input === undefined) throw new Error(`no input below label ${key}`)
      return input
    }
    await act(async () => {
      type(inputFor('fieldServerName'), 'demo')
      type(inputFor('fieldCommand'), 'node')
      const generate = [...container.querySelectorAll<HTMLButtonElement>('button')].find(candidate => candidate.textContent === 'previewPatch')
      generate!.click()
      await Promise.resolve()
    })
    expect(preview).toHaveBeenCalledTimes(1)
    const op = JSON.parse(preview.mock.calls[0]![0]) as { kind: string; config: Record<string, unknown> }
    expect(op).toMatchObject({ kind: 'add', config: { serverName: 'demo', transport: 'stdio', command: 'node' } })
    expect(op.config).not.toHaveProperty('toolCallTimeoutMs')
    expect(op.config).not.toHaveProperty('reconnectMaxAttempts')
    expect(op.config).not.toHaveProperty('keepEnv')
  })

  it('updates an env row value from a dispatched change', async () => {
    const container = await mount(editor())
    const value = container.querySelector<HTMLInputElement>('.dmcp-map-value')
    expect(value).not.toBeNull()
    await act(async () => {
      type(value!, 'new-')
      type(value!, 'new-value')
    })
    expect(value!.isConnected).toBe(true)
    expect(value!.value).toBe('new-value')
    await rerender(editor())
    expect(container.querySelector('.dmcp-map-value')).toBe(value)
    expect(value!.value).toBe('new-value')
  })
})
