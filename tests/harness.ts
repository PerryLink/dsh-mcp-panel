/**
 * Shared test harness: real Cordis Context, real Session/ToolRuntime/
 * CommandRuntime services, a fake Loader face, and a minimal fake Agent.
 * The `/mcp` command is exercised through the REAL commands service, so the
 * command/run + command/done lifecycle events land in a real session log.
 *
 * @module dsh-mcp-panel/test/harness
 */

import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import CommandRuntime from '@deepseek-ai/dsh-commands'
import { buildSessionHeader, checkSessionLog, SessionId, type Session } from '@deepseek-ai/dsh-session'
import { ArraySessionData } from '@deepseek-ai/dsh-session-data'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionStore from '@deepseek-ai/dsh-session-store'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import type { McpLoaderRow } from '../src/aggregate.ts'
import type { McpPanelService } from '../src/service.ts'

/** Fake loader entry: the stable Entry face the service reads. */
export interface FakeEntry {
  /** Loader-composed id (may carry an enclosing group prefix such as `include:`). */
  readonly id: string
  disabled: boolean
  readonly fiber: { readonly state: number } | undefined
  readonly options: {
    readonly id: string
    readonly name: string
    config?: unknown
  }
}

/** Build one fake mcp-client loader row. */
export function mcpRow(entryId: string, config: unknown, state = 2, disabled = false): FakeEntry {
  return {
    id: entryId,
    disabled,
    fiber: state === -1 ? undefined : { state },
    options: { id: entryId, name: '@deepseek-ai/dsh-mcp-client', config },
  }
}

/** Build one fake Loader row of any module name (manager and server rows). */
export function moduleRow(entryId: string, moduleName: string, config: unknown, state = 2, disabled = false): FakeEntry {
  return {
    id: entryId,
    disabled,
    fiber: state === -1 ? undefined : { state },
    options: { id: entryId, name: moduleName, config },
  }
}

/** Build one fake row nested under an enclosing group (group-prefixed `id`). */
export function nestedMcpRow(groupId: string, entryId: string, config: unknown, state = 2, disabled = false): FakeEntry {
  return {
    id: `${groupId}:${entryId}`,
    disabled,
    fiber: state === -1 ? undefined : { state },
    options: { id: entryId, name: '@deepseek-ai/dsh-mcp-client', config },
  }
}

/**
 * A structurally complete fake agent: real session, real context; every
 * driver-shaped member is a no-op (the commands service only reads
 * `agent.session` and uses the agent as a scope key).
 *
 * @param session - the agent's session.
 * @returns the fake agent.
 */
export function makeAgent(session: Session): Agent {
  const fake = {
    id: session.id,
    options: {},
    session,
    inbox: {},
    status: 'idle',
    ctx: new Context(),
    cancel: () => undefined,
    whenIdle: async () => undefined,
    runMaintenance: async (task: (signal: AbortSignal) => Promise<unknown>) => task(new AbortController().signal),
    send: () => undefined,
    followup: () => undefined,
    steer: () => undefined,
    inject: () => undefined,
  }
  return fake as unknown as Agent
}

/**
 * R6: construct an array-backed session directly and publish it through the
 * store. Keeps the old `ctx.sessions.create` synchronous contract and the
 * `session/created` announcement; 0.3 array data binds the `sessionData`
 * service that creates it, so the harness mounts a provider before this runs.
 *
 * @param ctx - context owning the mounted `SessionStore`.
 * @param id - explicit session id (the new API has no auto-id).
 * @returns the entered and announced session.
 */
export function createLiveSession(ctx: Context, id: SessionId): Session {
  const sessionData = ctx.get('sessionData')
  if (sessionData === undefined) {
    throw new Error('harness: createLiveSession requires the sessionData service (mount PersistedSessionDataService first)')
  }
  const header = buildSessionHeader(id)
  const data = new ArraySessionData(checkSessionLog(id, header, undefined, undefined, 'snapshot'), sessionData)
  const session = ctx.sessions.prepare(data, { mode: 'create' })
  ctx.effect(function* () {
    const detach = ctx.sessions.enter(session)
    try {
      ctx.sessions.announce(session)
    } catch (error) {
      detach()
      throw error
    }
    yield async () => {
      await data.close()
      detach()
    }
  }, 'test: createLiveSession')
  return session
}

/** Everything a mounted harness hands back to a test. */
export interface Harness {
  readonly ctx: Context
  readonly session: Session
  readonly agent: Agent
  readonly service: McpPanelService
  /**
   * The LIVE fake-loader row array: the loader face iterates it on every
   * read, so a test can mutate it to simulate the web profile's live patch
   * reload (e.g. the loader re-applying a written override).
   */
  readonly loaderEntries: FakeEntry[]
}

/**
 * Mount real session/tools/commands services, a fake loader, and this plugin.
 *
 * @param entries - fake loader entries (mcp-client rows and others).
 * @param config - raw plugin config.
 * @param jobs - optional fake background-job registry.
 * @param services - extra services to provide before the plugin mounts
 *   (e.g. a fake `mcpManager`, or an unreadable one for the fallback tests).
 * @returns the mounted harness.
 */
export async function mountHarness(
  entries: FakeEntry[] = [],
  config: Record<string, unknown> = {},
  jobs?: unknown,
  services: Record<string, unknown> = {},
): Promise<Harness> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  // 0.3: the store registers kernel states on `sessionData` and array data
  // binds the creating service; the provider must mount before both uses.
  await ctx.plugin(PersistedSessionDataService)
  const session = createLiveSession(ctx, SessionId('harness-session'))
  ctx.provide('systemPrompt', { tools: () => () => undefined, section: () => () => undefined } as never)
  await ctx.plugin(ToolRuntime)
  // 0.2.3: tools dispatch through a selected native root registry.
  await ctx.plugin(NativeToolRegistry as unknown as import('@deepseek-ai/cordis').Plugin)
  await ctx.plugin(CommandRuntime)
  if (jobs !== undefined) ctx.provide('jobs', jobs as never)
  for (const [name, service] of Object.entries(services)) ctx.provide(name as never, service as never)
  ctx.provide('loader', {
    entries: function* (): IterableIterator<FakeEntry> {
      for (const entry of entries) yield entry
    },
  } as never)
  const plugin = await import('../src/index.ts')
  await ctx.plugin(plugin as unknown as import('@deepseek-ai/cordis').Plugin, config)
  const service = ctx.get('mcpPanel') as McpPanelService
  return { ctx, session, agent: makeAgent(session), service, loaderEntries: entries }
}

/** Run one slash command through the real commands service. */
export function runCommand(harness: Harness, line: string) {
  // rc8 execute(agent, line, images, signal): plain invocations carry no images.
  return harness.ctx.commands.execute(harness.agent, line, [], new AbortController().signal)
}

/** Re-exported for specs that assemble loader rows directly. */
export type { McpLoaderRow }
