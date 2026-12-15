// @vitest-environment jsdom
/**
 * Manager editor behavior: Settings-backed preview -> write, owner review
 * state, and the credential helper that never reflects a stored value.
 *
 * @module dsh-mcp-panel/test/client-manager-editor
 */

import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ManagerServerEditor, type ManagerServerEditorProps } from '../src/client/ManagerServerEditor.tsx'

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

let mounted: { root: Root; container: HTMLDivElement } | null = null

afterEach(async () => {
  if (mounted !== null) {
    const current = mounted
    await act(async () => { current.root.unmount() })
    current.container.remove()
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
  return container
}

function inputFor(container: HTMLElement, key: string): HTMLInputElement {
  const label = [...container.querySelectorAll('label')].find(candidate => candidate.textContent?.includes(key))
  const input = label?.querySelector('input')
  if (input === null || input === undefined) throw new Error(`no input below label ${key}`)
  return input
}

function type(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  if (setter === undefined) throw new Error('HTMLInputElement value setter missing')
  setter.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function button(container: HTMLElement, key: string): HTMLButtonElement {
  const found = [...container.querySelectorAll<HTMLButtonElement>('button')].find(candidate => candidate.textContent === key)
  if (found === undefined) throw new Error(`missing button ${key}`)
  return found
}

const t = ((key: string) => key) as ManagerServerEditorProps['t']

describe('ManagerServerEditor', () => {
  it('previews an add operation and writes the reviewed token and revision', async () => {
    const previewManager = vi.fn(async (_op: string) => ({
      preview: '{"transport":"stdio"}', namespace: 'mcp', revision: 1, token: 'wpt_1', tokenExpiresAt: 1,
    }))
    const writeManager = vi.fn(async (_op: string, _token: string, _revision: number) => ({
      namespace: 'mcp', approvalPath: 'unattended-write' as const, note: 'ok',
    }))
    const onWritten = vi.fn()
    const container = await mount(
      <ManagerServerEditor
        t={t}
        mode="add"
        view={null}
        writeEnabled
        actions={{ previewManager, writeManager, storeCredential: vi.fn() }}
        onClose={vi.fn()}
        onWritten={onWritten}
      />,
    )
    await act(async () => {
      type(inputFor(container, 'fieldServerName'), 'demo')
      type(inputFor(container, 'fieldCommand'), 'node')
    })
    await act(async () => {
      button(container, 'previewManagerChange').click()
      await Promise.resolve()
      await Promise.resolve()
    })
    const op = JSON.parse(previewManager.mock.calls[0]![0]) as Record<string, unknown>
    expect(op).toMatchObject({
      kind: 'add',
      config: { serverName: 'demo', transport: 'stdio', command: 'node' },
    })
    expect(container.textContent).toContain('managerPreviewTarget')

    await act(async () => {
      button(container, 'writeManager').click()
      await Promise.resolve()
    })
    await act(async () => {
      button(container, 'confirmWrite').click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(writeManager).toHaveBeenCalledWith(previewManager.mock.calls[0]![0], 'wpt_1', 1)
    expect(onWritten).toHaveBeenCalledTimes(1)
  })

  it('stores a credential through the injected action and clears the secret field', async () => {
    const storeCredential = vi.fn(async (ref: string) => ({ ref }))
    const container = await mount(
      <ManagerServerEditor
        t={t}
        mode="add"
        view={null}
        writeEnabled
        actions={{ previewManager: vi.fn(), writeManager: vi.fn(), storeCredential }}
        onClose={vi.fn()}
        onWritten={vi.fn()}
      />,
    )
    await act(async () => {
      type(inputFor(container, 'credentialRef'), 'MCP_DEMO_TOKEN')
      type(inputFor(container, 'credentialValue'), 'top-secret')
    })
    await act(async () => {
      button(container, 'storeCredential').click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(storeCredential).toHaveBeenCalledWith('MCP_DEMO_TOKEN', 'top-secret')
    expect(inputFor(container, 'credentialValue').value).toBe('')
    expect(container.textContent).toContain('credentialStored')
    expect(container.textContent).not.toContain('top-secret')
  })
})
