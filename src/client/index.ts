/**
 * `dsh-mcp-panel`, browser half: mounts the `mcpPanel` Remote contribution,
 * then registers the MCP management console tab (id `mcp`) into whichever
 * Plugins settings slot the host declares: the current Desktop line moved
 * the tab to `settings.plugins.tab`, while the 0.2.2/0.2.3 dev line removed
 * that key and renders plugin tabs on the Plugin Manager page through
 * `plugins.tab`. The slot name is feature-detected at runtime; the component
 * and its props are identical in either slot. All data arrives through the
 * `remote.mcpPanel` namespace — the tab issues no other RPC and holds no
 * state of its own beyond expansion, the editor/trial forms, and the last
 * loaded snapshot. The current session id (for approval routing) is read
 * from the sessions store at call time.
 *
 * @module dsh-mcp-panel/client
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
// Type-only: the api-remotes client declares the 'remote' service on the
// client Context (the shell graph owns the runtime value; this package reads
// the merged contract).
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only: both host lines' settings slot contracts. The Desktop line
// declares 'settings.plugins.tab' through its settings-plugins package (not
// a devDependency here); the 0.2.3 dev line declares 'plugins.tab' through
// ui-plugin-manager. The runtime name stays a plain string so neither line's
// absence breaks the other's build.
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import { McpPanelTab, type McpPanelTabInjected } from './McpPanelTab.tsx'
// The harness locale registry accepts only the 'en' | 'zh' UI language codes
// today (its LocaleDictOf face), so the tab ships those two dictionaries and
// follows the app's UI language. The `/mcp` command language is a separate
// plugin config (`outputLanguage`) with its own five-language dictionaries.
import { en, zh, type McpPanelLocaleKey } from './locales.ts'
import { ja } from './locales-ja.ts'
import { es } from './locales-es.ts'
import { fr } from './locales-fr.ts'
import { de } from './locales-de.ts'
import { ru } from './locales-ru.ts'
import { pt } from './locales-pt.ts'
import { MCP_PANEL_REMOTE } from './remote.ts'
import { installPanelStyles } from './styles.ts'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type {
  McpPanelSnapshot,
  McpTrialResultWire,
  ManagerPreview,
  ManagerWriteResult,
  CredentialStoreResult,
  McpAuthorizationView,
  PatchOpenResult,
  PatchPreview,
  PatchWriteResult,
  ProbeStarted,
  RestartResult,
  ServerActionResult,
} from '../wire.ts'

export type { McpPanelTabInjected, McpPanelTabProps } from './McpPanelTab.tsx'
export type { McpPanelLocaleKey } from './locales.ts'
export { presentMcpPanel, connectionBadge, probeBadge } from './present.ts'
export type { PresentedMcpPanel, PresentedProbeRow, PresentedServerRow, BadgeTone } from './present.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** MCP management console copy. */
    'settings.mcpPanel': McpPanelLocaleKey
  }
}

/** Dictionary namespace owned by this plugin. */
export const NS = 'settings.mcpPanel'

/** Plugin name: matches the package name, the graph row id, and the bundle id. */
export const name = 'dsh-mcp-panel'

/** Services the console reads; `remote.mcpPanel` appears once this plugin mounts its contribution. */
export const inject = ['slots', 'locale', 'remote', 'sessions']

/**
 * Minimal structural contract of the client slots registry this console tab
 * registers into. Declared locally because the service's owner package moved
 * across harness lines (rc.2's client runtime, then the UI renderer); the
 * runtime contract is structural, so only the two call sites this client uses
 * are named here.
 */
interface McpPanelSlots {
  inject(slot: string, callback: () => unknown): void
  /** Slot declaration/version counter; absent on older host lines. */
  getVersion?: (key: string) => number
  register(options: {
    name: string
    id: 'mcp'
    order: number
    label: () => string
    locale: string
    inject: () => McpPanelTabInjected
  }, component: unknown): () => void
}

/** Settings-page slot name declared by the current Desktop line. */
const TAB_SLOT_SETTINGS = 'settings.plugins.tab'

/** Plugin Manager page slot name declared by the 0.2.2/0.2.3 dev line. */
const TAB_SLOT_LEGACY = 'plugins.tab'

/**
 * Browser plugin body: dictionaries, the scoped stylesheet, the Remote
 * contribution mount, and the settings tab registration.
 *
 * @param ctx - client root context.
 */
export async function apply(ctx: ClientContext): Promise<void> {
  const parentFiber = (ctx as unknown as { fiber?: { isDisposed?: boolean; signal?: AbortSignal } }).fiber
  if (parentFiber?.isDisposed || parentFiber?.signal?.aborted) return
  ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }), 'dsh-mcp-panel: dictionaries')
  ctx.effect(() => installPanelStyles(), 'dsh-mcp-panel: stylesheet')

  // $mount registers the 'remote:mcpPanel' namespace service and owns its
  // removal for this fiber's lifetime.
  await ctx.remote.$mount(MCP_PANEL_REMOTE)
  if (parentFiber?.isDisposed || parentFiber?.signal?.aborted) return

  ctx.inject(['remote:mcpPanel'], (scope) => {
    const scopeFiber = (scope as unknown as { fiber?: { isDisposed?: boolean; signal?: AbortSignal } }).fiber
    if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) return
    // The slots service owner moved across harness lines (rc.2's client
    // runtime, then the UI renderer); read it through the local structural
    // contract so both lines compile against the same runtime shape.
    const slots = scope.get('slots') as unknown as McpPanelSlots
    const t = scope.locale.bind(NS)
    const unwrap = <T>(result: RemoteResult<T>, method: string): T => {
      if (!result.ok) {
        throw new Error(`mcpPanel.${method} failed: ${result.error.code}: ${result.error.message}`)
      }
      return result.value
    }
    const status: McpPanelTabInjected['status'] = async () =>
      unwrap<McpPanelSnapshot>(await scope.remote.mcpPanel.status(), 'status')
    const probe: McpPanelTabInjected['probe'] = async (serverName) =>
      unwrap<ProbeStarted>(await scope.remote.mcpPanel.probe(serverName), 'probe')
    const restart: McpPanelTabInjected['restart'] = async (serverName) =>
      unwrap<RestartResult>(await scope.remote.mcpPanel.restart(serverName), 'restart')
    const previewPatch: McpPanelTabInjected['previewPatch'] = async (opJson) =>
      unwrap<PatchPreview>(await scope.remote.mcpPanel.previewPatch(opJson), 'previewPatch')
    const writePatch: McpPanelTabInjected['writePatch'] = async (opJson, token) =>
      unwrap<PatchWriteResult>(await scope.remote.mcpPanel.writePatch(opJson, token, currentSessionId(scope.get('sessions'))), 'writePatch')
    const previewManager: McpPanelTabInjected['previewManager'] = async (opJson) =>
      unwrap<ManagerPreview>(await scope.remote.mcpPanel.previewManager(opJson), 'previewManager')
    const writeManager: McpPanelTabInjected['writeManager'] = async (opJson, token, revision) =>
      unwrap<ManagerWriteResult>(await scope.remote.mcpPanel.writeManager(opJson, token, revision, currentSessionId(scope.get('sessions'))), 'writeManager')
    const startAuthorization: McpPanelTabInjected['startAuthorization'] = async (serverName) =>
      unwrap<McpAuthorizationView | null>(await scope.remote.mcpPanel.startAuthorization(serverName), 'startAuthorization')
    const cancelAuthorization: McpPanelTabInjected['cancelAuthorization'] = async (serverName, attemptId) =>
      unwrap<ServerActionResult>(await scope.remote.mcpPanel.cancelAuthorization(serverName, attemptId), 'cancelAuthorization')
    const signOut: McpPanelTabInjected['signOut'] = async (serverName) =>
      unwrap<ServerActionResult>(await scope.remote.mcpPanel.signOut(serverName), 'signOut')
    const storeCredential: McpPanelTabInjected['storeCredential'] = async (ref, value) =>
      unwrap<CredentialStoreResult>(await scope.remote.mcpPanel.storeCredential(ref, value), 'storeCredential')
    const openPatchFile: McpPanelTabInjected['openPatchFile'] = async () =>
      unwrap<PatchOpenResult>(await scope.remote.mcpPanel.openPatchFile(), 'openPatchFile')
    const callTool: McpPanelTabInjected['callTool'] = async (requestJson) =>
      unwrap<McpTrialResultWire>(await scope.remote.mcpPanel.callTool(requestJson, currentSessionId(scope.get('sessions'))), 'callTool')

    // Manager status is runtime state that official Connectors also follows
    // through the manager Remote stream. Re-read this panel's snapshot on each
    // list; connector-only fields (tool inventory, probes) still need the
    // snapshot read, so streaming the whole snapshot would duplicate them.
    const watchManager: McpPanelTabInjected['watchManager'] = (onChange) => {
      const remote = scope.remote as typeof scope.remote & {
        $stream?: (options: {
          name: string
          open: (signal: AbortSignal) => AsyncIterable<unknown>
          ended: () => Error
        }) => { [Symbol.asyncIterator](): AsyncIterator<{ accept?: () => void }>; dispose?: () => Promise<void> }
      }
      // Optional capability: read the namespace service through the context
      // lookup instead of property access, so a host without mcp-manager does
      // not throw "cannot get property remote.mcpManager without inject" and
      // the legacy-row view still renders. Probe DSH 0.4.0+'s colon key before
      // falling back to the 0.3.x dot key.
      const getService = scope.get as unknown as (name: string) => unknown
      const manager = (getService.call(scope, 'remote:mcpManager') ?? scope.get('remote:mcpManager')) as {
        watch?: (signal?: AbortSignal) => AsyncIterable<unknown>
      } | undefined
      if (manager?.watch === undefined || remote.$stream === undefined) return () => undefined
      const stream = remote.$stream({
        name: 'MCP manager',
        open: (signal: AbortSignal) => manager.watch!(signal),
        ended: () => new Error('MCP manager stream ended'),
      })
      let disposed = false
      void (async () => {
        try {
          for await (const item of stream) {
            if (disposed) break
            item.accept?.()
            onChange()
          }
        } catch {
          // The panel still has optional polling, and a later mount can reopen
          // the stream; a carrier loss must not break the settings tab.
        }
      })()
      return () => {
        disposed = true
        void stream.dispose?.()
      }
    }

    /**
     * Register the tab into one slot. Unknown or not-yet-declared slots throw
     * (every observed host validates the name against its SlotMap), so the
     * caller decides whether to fall back to the other slot; startup keeps
     * going either way.
     */
    const registerTab = (slot: string): (() => void) | undefined => {
      try {
        return slots.register({
          name: slot,
          id: 'mcp',
          order: 30,
          label: () => t('tab'),
          locale: NS,
          inject: (): McpPanelTabInjected => ({
            status, probe, restart, watchManager,
            previewPatch, writePatch, previewManager, writeManager,
            startAuthorization, cancelAuthorization, signOut,
            storeCredential,
            openPatchFile, callTool,
          }),
        }, McpPanelTab)
      } catch (error) {
        try {
          scope.logger('dsh-mcp-panel').warn('MCP settings tab registration failed for %o: %o', slot, error)
        } catch {
          // Logging is best-effort; a slot probe must never abort boot.
        }
        return undefined
      }
    }

    /** Declaration version of one slot (`0` = never declared). */
    const slotVersion = (slot: string): number => {
      try {
        return slots.getVersion?.(slot) ?? 0
      } catch {
        return 0
      }
    }

    /**
     * Register under the slot the host has already declared, preferring the
     * settings slot when both are known. Returns false when neither is known
     * yet (the late-declaration path takes over).
     */
    const registerDeclaredSlot = (): boolean => {
      const settingsDeclared = slotVersion(TAB_SLOT_SETTINGS) > 0
      const legacyDeclared = slotVersion(TAB_SLOT_LEGACY) > 0
      if (!settingsDeclared && !legacyDeclared) return false
      const preferred = settingsDeclared ? TAB_SLOT_SETTINGS : TAB_SLOT_LEGACY
      const fallback = preferred === TAB_SLOT_SETTINGS ? TAB_SLOT_LEGACY : TAB_SLOT_SETTINGS
      // Only fall back when the preferred name is refused (a stale version
      // counter or a host whose SlotMap lacks the key): never register both.
      return registerTab(preferred) !== undefined || registerTab(fallback) !== undefined
    }

    /**
     * Neither slot is declared yet. Watch both declaration lifetimes and
     * register exactly one tab: whichever arrives first, with the settings
     * slot winning a same-tick tie and replacing an earlier legacy
     * registration as soon as it appears. Reconciles run in a microtask so
     * two callbacks from the same parent `register()` call produce one
     * registration, and the two injections are independent so a host that
     * rejects one key still gets the other.
     */
    const registerOnDeclaration = (): void => {
      const declared = new Map<string, number>()
      let active: { slot: string; generation: number; dispose: () => void } | null = null
      let scheduled = false

      // Declaration callbacks are authoritative here: `getVersion` is
      // monotonic (a collapsed declaration keeps its version), so it cannot
      // tell a live lifetime from a historical one.
      const isDeclared = (slot: string): boolean => declared.has(slot)

      const reconcile = (): void => {
        scheduled = false
        const target = isDeclared(TAB_SLOT_SETTINGS) ? TAB_SLOT_SETTINGS
          : isDeclared(TAB_SLOT_LEGACY) ? TAB_SLOT_LEGACY
          : undefined
        if (target === undefined) return
        const generation = declared.get(target) ?? 0
        // A live registration for the same declaration lifetime is already
        // exactly what this host needs.
        if (active !== null && active.slot === target && active.generation === generation) return
        const dispose = registerTab(target)
        if (dispose === undefined) {
          // Keep a still-live registration of the same slot, else try the
          // other declared slot (a re-declaration can invalidate our entry).
          if (active !== null && active.slot === target) return
          const other = target === TAB_SLOT_SETTINGS ? TAB_SLOT_LEGACY : TAB_SLOT_SETTINGS
          if (!isDeclared(other)) return
          const fallback = registerTab(other)
          if (fallback === undefined) return
          const previous = active
          active = { slot: other, generation: declared.get(other) ?? 0, dispose: fallback }
          previous?.dispose()
          return
        }
        const previous = active
        active = { slot: target, generation, dispose }
        previous?.dispose()
      }

      const schedule = (): void => {
        if (scheduled) return
        scheduled = true
        queueMicrotask(() => {
          try {
            reconcile()
          } catch {
            // Feature detection must never abort startup; a later
            // declaration (or a reload) gets another attempt.
          }
        })
      }

      const onDeclaration = (slot: string): (() => void) => {
        const generation = (declared.get(slot) ?? 0) + 1
        declared.set(slot, generation)
        schedule()
        return () => {
          // Declaration collapsed: the registry dropped the entries that
          // lived under it, so let the other declared slot take over.
          if (declared.get(slot) !== generation) return
          declared.delete(slot)
          schedule()
        }
      }

      const inject = (slot: string): void => {
        try {
          slots.inject(slot, () => onDeclaration(slot))
        } catch (error) {
          try {
            scope.logger('dsh-mcp-panel').warn('slots.inject(%o) failed: %o', slot, error)
          } catch {
            // Best-effort logging only.
          }
        }
      }
      inject(TAB_SLOT_SETTINGS)
      inject(TAB_SLOT_LEGACY)
    }

    if (!registerDeclaredSlot()) registerOnDeclaration()
  })
}

/**
 * Read the current session id from the sessions store face (structural: the
 * store shape differs across harness lines, so only the leaves are read).
 * `SessionListState.current` was removed on the 0.1.6 line, so the session the
 * main view retains is derived from the per-session retention facts (the
 * upstream `ui-session` pattern); a host that still publishes `current` wins,
 * so both lines agree.
 */
function currentSessionId(sessions: unknown): string | undefined {
  try {
    const list = (sessions as { list?: unknown } | null)?.list
    if (typeof list !== 'object' || list === null) return undefined
    const getSnapshot = (list as { getSnapshot?: unknown }).getSnapshot
    if (typeof getSnapshot !== 'function') return undefined
    const snapshot = (getSnapshot as () => {
      current?: unknown
      byId?: Record<string, { retainedBy?: { mainView?: number } } | undefined>
    })()
    const current = snapshot.current
    if (typeof current === 'string' && current !== '') return current
    const byId = snapshot.byId
    if (byId === null || typeof byId !== 'object') return undefined
    for (const [id, entry] of Object.entries(byId)) {
      if ((entry?.retainedBy?.mainView ?? 0) > 0) return id
    }
    return undefined
  } catch {
    return undefined
  }
}
