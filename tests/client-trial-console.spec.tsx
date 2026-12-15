// @vitest-environment jsdom
/**
 * Trial-console behavior: schema display, pipeline call, and the local
 * recent-call history.
 *
 * @module dsh-mcp-panel/test/client-trial-console
 */

import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { TrialConsole, type TrialConsoleProps } from '../src/client/TrialConsole.tsx'
import type { McpServerView, McpTrialResultWire } from '../src/wire.ts'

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
  await act(async () => { await Promise.resolve() })
  return container
}

const t = ((key: string) => key) as TrialConsoleProps['t']

function server(): McpServerView {
  return {
    serverName: 'demo',
    source: 'manager',
    tools: [{
      name: 'mcp__demo__echo',
      description: 'echo',
      inputSchema: { type: 'object', properties: { q: { type: 'string' } } },
      outputSchema: { type: 'object', properties: { result: { type: 'string' } } },
      schemaChars: 80,
    }],
    toolCount: 1,
  } as unknown as McpServerView
}

describe('TrialConsole', () => {
  it('shows input/output schemas, calls the pipeline, and records a recent call', async () => {
    const result: McpTrialResultWire = {
      callId: 'call-1',
      isError: false,
      truncated: false,
      durationMs: 12,
      resultJson: '{"value":null,"content":[]}',
    }
    const callTool = vi.fn(async (_request: string) => result)
    const container = await mount(
      <TrialConsole
        t={t}
        servers={[server()]}
        policy={{ enabled: true, timeoutMs: 1000, maxResultChars: 10000 }}
        callTool={callTool}
      />,
    )
    expect(container.textContent).toContain('trialSchema')
    expect(container.textContent).toContain('trialOutputSchema')
    const run = [...container.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'trialRun')
    expect(run).toBeDefined()
    await act(async () => {
      run!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(callTool).toHaveBeenCalledTimes(1)
    expect(JSON.parse(callTool.mock.calls[0]![0])).toMatchObject({
      serverName: 'demo', toolName: 'mcp__demo__echo',
    })
    expect(container.textContent).toContain('trialHistory')
    expect(container.textContent).toContain('call-1')
  })
})
