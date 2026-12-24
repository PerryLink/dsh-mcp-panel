// @vitest-environment jsdom
/**
 * Client registration wiring tests: the browser half mounts the exact Remote
 * contribution the host typert manifest carries, registers the settings tab
 * with the right identity, unwraps RemoteResult envelopes, and installs its
 * scoped stylesheet. Pure registration behavior — no component rendering.
 *
 * The tab slot moved across host lines (`settings.plugins.tab` on the current
 * Desktop line, `plugins.tab` on the 0.2.2/0.2.3 dev line), so these tests
 * pin the feature detection: declared slots register directly, undeclared
 * hosts wait for a declaration and still end up with exactly one live tab.
 *
 * @module dsh-mcp-panel/test/client-registration.spec
 */

import { describe, expect, it, vi } from 'vitest'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { apply, NS } from '../src/client/index.ts'
import { MCP_PANEL_REMOTE } from '../src/client/remote.ts'
import { TYPERT } from '../src/typert.host.ts'

/** Host slot-line knobs for one fake client root. */
interface FakeHostOptions {
  /** Slot keys the fake host has already declared (mirrors `getVersion`). */
  declared?: readonly string[]
  /** Set false to model an older slots service without `getVersion`. */
  getVersion?: boolean
  /** Return true to make `register` refuse that slot name. */
  registerThrows?: (slot: string) => boolean
}

/** One recorded registration plus its disposer. */
interface RecordedRegistration {
  options: Record<string, unknown>
  component: unknown
  dispose: ReturnType<typeof vi.fn>
}

/**
 * Fake client root recording every registration the plugin makes. The slots
 * fake models a real registry: `inject` runs its callback immediately when the
 * key is already declared and otherwise waits for {@link FakeHost.declare}.
 */
function makeCtx(
  remoteStatus: () => Promise<unknown>,
  remoteProbe: (name: string) => Promise<unknown> = async () => ({ ok: true, value: { jobId: 'mcp-probe-1', note: 'x' } }),
  options: FakeHostOptions = {},
) {
  const declared = new Set(options.declared ?? ['plugins.tab'])
  const callbacks = new Map<string, () => unknown>()
  const cleanups = new Map<string, () => unknown>()
  /** Fire one pending inject callback and remember its collapse cleanup. */
  const fire = (slot: string): void => {
    const callback = callbacks.get(slot)
    if (callback === undefined) return
    const cleanup = callback()
    if (typeof cleanup === 'function') cleanups.set(slot, cleanup as () => unknown)
  }
  const registered: RecordedRegistration[] = []
  const disposed: string[] = []
  const mounted: unknown[] = []
  const slots = {
    inject: vi.fn((name: string, callback: () => unknown) => {
      callbacks.set(name, callback)
      if (declared.has(name)) fire(name)
      return () => { callbacks.delete(name) }
    }),
    register: vi.fn((registration: Record<string, unknown>, component: unknown) => {
      const slot = String(registration['name'])
      if (options.registerThrows?.(slot) === true) throw new Error(`slot "${slot}" is not declared`)
      const dispose = vi.fn(() => { disposed.push(slot) })
      registered.push({ options: registration, component, dispose })
      return dispose
    }),
    getVersion: options.getVersion === false
      ? undefined
      : vi.fn((key: string) => (declared.has(key) ? 1 : 0)),
  }
  const ctx = {
    locale: {
      register: vi.fn(() => () => undefined),
      bind: vi.fn(() => (key: string) => key),
    },
    remote: {
      $mount: vi.fn(async (contribution: unknown) => {
        mounted.push(contribution)
        return () => undefined
      }),
      mcpPanel: { status: remoteStatus, probe: remoteProbe },
    },
    slots,
    inject: vi.fn((_deps: string[], callback: (scope: unknown) => void) => { callback(ctx) }),
    effect: vi.fn((callback: () => unknown) => {
      callback()
      return () => undefined
    }),
    logger: vi.fn(() => ({ warn: vi.fn() })),
    // The client reads the slots registry through this service lookup; the
    // sessions store stays absent here (the call sites degrade to undefined).
    get: vi.fn((name: string) => (name === 'slots' ? slots : undefined)),
  }
  /** Declare one slot and fire the pending inject callback, like a parent entry. */
  const declare = (slot: string): void => {
    declared.add(slot)
    fire(slot)
  }
  /** Collapse one slot declaration: its inject effect cleanup runs. */
  const collapse = (slot: string): void => {
    declared.delete(slot)
    const cleanup = cleanups.get(slot)
    cleanups.delete(slot)
    cleanup?.()
  }
  return { ctx: ctx as unknown as ClientContext, registered, mounted, slots, declare, collapse, disposed, callbacks }
}

describe('client apply', () => {
  it('mounts the same descriptor the host typert manifest registers', async () => {
    const { ctx, mounted } = makeCtx(async () => ({ ok: true, value: null }))
    await apply(ctx)
    expect(ctx.remote.$mount).toHaveBeenCalledTimes(1)
    expect(mounted[0]).toBe(MCP_PANEL_REMOTE)
    // The host TYPERT and the client contribution share one canonical
    // descriptor object — the two codecs can never drift.
    expect(MCP_PANEL_REMOTE.descriptors[0]).toBe(TYPERT.invocations[0])
  })

  it('registers the MCP tab with its identity and dictionaries', async () => {
    const { ctx, registered } = makeCtx(async () => ({ ok: true, value: null }))
    await apply(ctx)
    expect(ctx.locale.register).toHaveBeenCalledWith(NS, expect.objectContaining({
      zh: expect.anything(), en: expect.anything(), ja: expect.anything(), es: expect.anything(),
      fr: expect.anything(), de: expect.anything(), ru: expect.anything(), pt: expect.anything(),
    }))
    expect(registered).toHaveLength(1)
    expect(registered[0]!.options).toMatchObject({
      name: 'plugins.tab',
      id: 'mcp',
      order: 30,
      locale: 'settings.mcpPanel',
    })
    expect(typeof registered[0]!.options['label']).toBe('function')
  })

  it('unwraps a successful RemoteResult into the snapshot value', async () => {
    const snapshot = { servers: [], probes: [], observed: false, patchFile: null, refreshIntervalMs: 0 }
    const { ctx, registered } = makeCtx(async () => ({ ok: true, value: snapshot }))
    await apply(ctx)
    const injected = (registered[0]!.options['inject'] as () => { status: () => Promise<unknown> })()
    await expect(injected.status()).resolves.toBe(snapshot)
  })

  it('surfaces Remote failures as errors without leaking their envelope', async () => {
    const { ctx, registered } = makeCtx(async () => ({
      ok: false,
      error: { code: 'service-unavailable', message: 'host down', details: {} },
    }))
    await apply(ctx)
    const injected = (registered[0]!.options['inject'] as () => { status: () => Promise<unknown> })()
    await expect(injected.status()).rejects.toThrow('mcpPanel.status failed: service-unavailable: host down')
  })

  it('unwraps a successful probe RemoteResult and forwards failures', async () => {
    type ProbeFace = { ok: true; value: { jobId: string; note: string } } | { ok: false; error: { code: string; message: string } }
    const probe = vi.fn(async (_serverName: string): Promise<ProbeFace> => ({ ok: true, value: { jobId: 'mcp-probe-9', note: 'panel-only' } }))
    const { ctx, registered } = makeCtx(async () => ({ ok: true, value: null }), probe)
    await apply(ctx)
    const injected = (registered[0]!.options['inject'] as () => { probe: (name: string) => Promise<unknown> })()
    await expect(injected.probe('web')).resolves.toEqual({ jobId: 'mcp-probe-9', note: 'panel-only' })
    expect(probe).toHaveBeenCalledWith('web')
    probe.mockResolvedValueOnce({ ok: false, error: { code: 'business', message: 'nope' } })
    await expect(injected.probe('web')).rejects.toThrow('mcpPanel.probe failed: business: nope')
  })

  it('installs the scoped stylesheet once', async () => {
    const { ctx } = makeCtx(async () => ({ ok: true, value: null }))
    await apply(ctx)
    expect(document.querySelector('style[data-dsh-mcp-panel]')).not.toBeNull()
  })
})

describe('settings tab slot selection', () => {
  it('registers only the new slot when the host declares settings.plugins.tab', async () => {
    const { ctx, registered, slots } = makeCtx(async () => ({ ok: true, value: null }), undefined, {
      declared: ['settings.plugins.tab'],
    })
    await apply(ctx)
    expect(registered.map(entry => entry.options['name'])).toEqual(['settings.plugins.tab'])
    expect(slots.inject).not.toHaveBeenCalled()
  })

  it('registers only the legacy slot when the host declares plugins.tab', async () => {
    const { ctx, registered, slots } = makeCtx(async () => ({ ok: true, value: null }), undefined, {
      declared: ['plugins.tab'],
    })
    await apply(ctx)
    expect(registered.map(entry => entry.options['name'])).toEqual(['plugins.tab'])
    expect(slots.inject).not.toHaveBeenCalled()
  })

  it('registers once (preferring the new slot) when the host declares both', async () => {
    const { ctx, registered, slots } = makeCtx(async () => ({ ok: true, value: null }), undefined, {
      declared: ['settings.plugins.tab', 'plugins.tab'],
    })
    await apply(ctx)
    expect(registered.map(entry => entry.options['name'])).toEqual(['settings.plugins.tab'])
    expect(slots.inject).not.toHaveBeenCalled()
  })

  it('injects both slots and registers once when both declarations arrive in one turn', async () => {
    const { ctx, registered, slots, declare } = makeCtx(async () => ({ ok: true, value: null }), undefined, {
      declared: [],
    })
    await apply(ctx)
    expect(slots.inject.mock.calls.map(([name]) => name)).toEqual(['settings.plugins.tab', 'plugins.tab'])
    expect(registered).toHaveLength(0)
    declare('plugins.tab')
    declare('settings.plugins.tab')
    await Promise.resolve()
    expect(registered.map(entry => entry.options['name'])).toEqual(['settings.plugins.tab'])
  })

  it('registers the legacy tab when only that slot ever declares', async () => {
    const { ctx, registered, declare } = makeCtx(async () => ({ ok: true, value: null }), undefined, {
      declared: [],
    })
    await apply(ctx)
    declare('plugins.tab')
    await Promise.resolve()
    expect(registered.map(entry => entry.options['name'])).toEqual(['plugins.tab'])
  })

  it('swaps a legacy registration for the new slot when the new declaration arrives later', async () => {
    const { ctx, registered, declare, disposed } = makeCtx(async () => ({ ok: true, value: null }), undefined, {
      declared: [],
    })
    await apply(ctx)
    declare('plugins.tab')
    await Promise.resolve()
    expect(registered.map(entry => entry.options['name'])).toEqual(['plugins.tab'])
    declare('settings.plugins.tab')
    await Promise.resolve()
    expect(registered.map(entry => entry.options['name'])).toEqual(['plugins.tab', 'settings.plugins.tab'])
    expect(registered[0]!.dispose).toHaveBeenCalledTimes(1)
    expect(disposed).toEqual(['plugins.tab'])
  })

  it('tracks declarations through an older slots service without getVersion', async () => {
    const { ctx, registered, declare } = makeCtx(async () => ({ ok: true, value: null }), undefined, {
      declared: [],
      getVersion: false,
    })
    await apply(ctx)
    declare('plugins.tab')
    await Promise.resolve()
    expect(registered.map(entry => entry.options['name'])).toEqual(['plugins.tab'])
  })

  it('returns to the legacy slot when the settings declaration collapses', async () => {
    const { ctx, registered, declare, collapse } = makeCtx(async () => ({ ok: true, value: null }), undefined, {
      declared: [],
    })
    await apply(ctx)
    declare('plugins.tab')
    await Promise.resolve()
    declare('settings.plugins.tab')
    await Promise.resolve()
    expect(registered.map(entry => entry.options['name'])).toEqual(['plugins.tab', 'settings.plugins.tab'])
    collapse('settings.plugins.tab')
    await Promise.resolve()
    expect(registered.map(entry => entry.options['name'])).toEqual([
      'plugins.tab',
      'settings.plugins.tab',
      'plugins.tab',
    ])
  })

  it('reads the optional manager namespace without touching the strict remote property', async () => {
    const { ctx, registered, slots } = makeCtx(async () => ({ ok: true, value: null }))
    const accept = vi.fn()
    const watch = vi.fn((_signal?: AbortSignal) => (async function* () {
      yield { accept }
    })())
    const manager = { watch }
    ;(ctx.get as unknown as ReturnType<typeof vi.fn>).mockImplementation((name: string) => (
      name === 'remote:mcpManager' ? manager : name === 'slots' ? slots : undefined
    ))
    Object.defineProperty(ctx.remote as object, 'mcpManager', {
      configurable: true,
      get() { throw new Error('Cannot get property "remote:mcpManager" without inject') },
    })
    const disposeStream = vi.fn(async () => undefined)
    const $stream = vi.fn((options: { open: (signal: AbortSignal) => AsyncIterable<unknown> }) => ({
      async *[Symbol.asyncIterator]() { yield* options.open(new AbortController().signal) },
      dispose: disposeStream,
    }))
    ;(ctx.remote as unknown as Record<string, unknown>)['$stream'] = $stream
    await apply(ctx)
    const injected = (registered[0]!.options['inject'] as () => {
      watchManager: (onChange: () => void) => () => void
    })()
    const onChange = vi.fn()
    const dispose = injected.watchManager(onChange)
    for (let i = 0; i < 5; i++) await Promise.resolve()
    expect(watch).toHaveBeenCalledTimes(1)
    expect(accept).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect($stream).toHaveBeenCalledTimes(1)
    dispose()
    expect(disposeStream).toHaveBeenCalled()
  })

  it('reads the DSH 0.4.0+ colon key remote:mcpManager before falling back to remote.mcpManager', async () => {
    const { ctx, registered, slots } = makeCtx(async () => ({ ok: true, value: null }))
    const accept = vi.fn()
    const watch = vi.fn((_signal?: AbortSignal) => (async function* () {
      yield { accept }
    })())
    const manager = { watch }
    ;(ctx.get as unknown as ReturnType<typeof vi.fn>).mockImplementation((name: string) => (
      name === 'remote:mcpManager' ? manager : name === 'slots' ? slots : undefined
    ))
    const disposeStream = vi.fn(async () => undefined)
    const $stream = vi.fn((options: { open: (signal: AbortSignal) => AsyncIterable<unknown> }) => ({
      async *[Symbol.asyncIterator]() { yield* options.open(new AbortController().signal) },
      dispose: disposeStream,
    }))
    ;(ctx.remote as unknown as Record<string, unknown>)['$stream'] = $stream
    await apply(ctx)
    const injected = (registered[0]!.options['inject'] as () => {
      watchManager: (onChange: () => void) => () => void
    })()
    const onChange = vi.fn()
    const dispose = injected.watchManager(onChange)
    for (let i = 0; i < 5; i++) await Promise.resolve()
    expect(watch).toHaveBeenCalledTimes(1)
    expect(accept).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledTimes(1)
    dispose()
    expect(disposeStream).toHaveBeenCalled()
  })

  it('falls back to the other slot when register refuses the preferred name', async () => {
    const { ctx, registered } = makeCtx(async () => ({ ok: true, value: null }), undefined, {
      declared: ['settings.plugins.tab', 'plugins.tab'],
      registerThrows: slot => slot === 'settings.plugins.tab',
    })
    await expect(apply(ctx)).resolves.toBeUndefined()
    expect(registered.map(entry => entry.options['name'])).toEqual(['plugins.tab'])
  })
})
