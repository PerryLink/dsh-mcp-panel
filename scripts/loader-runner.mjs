// scripts/loader-runner.mjs — real Loader composition runner for
// dsh-mcp-panel (community five-layer model, layer 4). An independent process
// boots a real Context, mounts the vendored Loader with the Include builtin,
// reads the given cordis.yml (service rows + plugin row + config), then
// asserts the plugin's contributions through the authoritative registries and
// executes one real behavior (the /mcp command) through the real commands
// service. Config is applied by the Loader, so a successful mount proves the
// built entry is loadable under plain Node (A1) and that inject resolution +
// config application both worked.
//
// Usage: node scripts/loader-runner.mjs <cordis.yml>
// Exit 0 prints DSH_LOADER_RESULT <json>; any load or assertion failure exits
// non-zero with the reason on stderr (used by the invalid-config and
// default-export regression cases). A FAILED row's own reason is re-thrown
// explicitly after `loader.await()` — see `rethrowFirstFailedRow` below for why
// the wait alone no longer carries it.

import { Context } from '@deepseek-ai/cordis'
import Include from '@deepseek-ai/cordis-plugin-include'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import { buildSessionHeader, checkSessionLog, SessionId } from '@deepseek-ai/dsh-session'
import { ArraySessionData } from '@deepseek-ai/dsh-session-data'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const configArgument = process.argv[2]
if (configArgument === undefined) {
  console.error('usage: loader-runner.mjs <cordis.yml>')
  process.exit(2)
}

const configPath = resolve(configArgument)
// Resolve bare package rows from this repository's dependency tree so the
// composition works with config files written anywhere (e.g. a temp dir).
const configRequire = createRequire(resolve(import.meta.dirname, '../package.json'))

const ctx = new Context()
/**
 * Error-severity log records, kept so a failed row's reason survives for the
 * assertion. `levels: { default: 0 }` is `LoggerLevel.ERROR`, so only error
 * records reach this exporter; `message.level` is the numeric severity and
 * `message.args[0]` carries the error the loader logged for the failed row.
 * @type {Error[]}
 */
const capturedErrors = []
ctx.logger.exporter({
  levels: { default: 0 },
  export: (message) => {
    if (message.level !== 0) return
    const [first] = message.args
    capturedErrors.push(first instanceof Error ? first : new Error(String(first ?? 'loader error')))
  },
})
try {
  ctx.baseUrl = `${pathToFileURL(dirname(configPath)).href}/`
  await ctx.plugin(Loader)
  ctx.loader.internal = /** @type {any} */ ({
    version: 'v2',
    async import(specifier) {
      if (specifier.startsWith('file:')) return import(specifier)
      if (specifier.startsWith('node:')) return import(specifier)
      const absolute = /^([a-zA-Z]:)?[\\/]/u.test(specifier)
      return import(pathToFileURL(absolute ? specifier : configRequire.resolve(specifier)).href)
    },
  })
  ctx.loader.builtins.include = Include
  await ctx.loader.create({
    name: 'cordis:include',
    config: { path: pathToFileURL(configPath).href },
  })
  await ctx.loader.await()
  rethrowFirstFailedRow()

  // Authoritative registries carry the plugin's contributions.
  const service = ctx.get('mcpPanel')
  if (service === undefined) {
    throw new Error('Loader composition: mcpPanel service is missing from the context')
  }
  // R6: array-backed data handed straight to the store keeps the removed
  // synchronous `ctx.sessions.create` contract. 0.3 array data binds the
  // `sessionData` service the composition mounts (the persisted provider row).
  const sessionId = SessionId('dsh-mcp-panel-loader-runner')
  const sessionDataService = ctx.get('sessionData')
  if (sessionDataService === undefined) throw new Error('Loader composition: sessionData service is missing')
  const sessionData = new ArraySessionData(checkSessionLog(sessionId, buildSessionHeader(sessionId), undefined, undefined, 'snapshot'), sessionDataService)
  const session = ctx.sessions.prepare(sessionData, { mode: 'create' })
  ctx.effect(function* () {
    yield ctx.sessions.enter(session)
    ctx.sessions.announce(session)
  }, 'loader-runner: createLiveSession')
  const agent = /** @type {any} */ ({
    id: session.id,
    options: { provider: 'deepseek', model: 'demo-model' },
    session,
    inbox: {},
    status: 'idle',
    ctx,
    cancel: () => undefined,
    whenIdle: async () => undefined,
    runMaintenance: async (task) => task(new AbortController().signal),
    send: () => undefined,
    followup: () => undefined,
    steer: () => undefined,
    inject: () => undefined,
  })
  if (ctx.commands.list(agent).find(entry => entry.name === 'mcp') === undefined) {
    throw new Error('Loader composition: /mcp command is missing from the commands registry')
  }

  // Real behavior: /mcp through the real commands service on an empty
  // composition reports the empty-state line (English default).
  // rc8 execute(agent, line, images, signal): plain invocations carry no images.
  const execution = await ctx.commands.execute(agent, '/mcp', [], new AbortController().signal)
  const text = execution?.result?.text ?? ''
  if (!text.includes('No MCP servers configured')) {
    throw new Error(`Loader composition: /mcp returned ${JSON.stringify(execution?.result)}`)
  }

  const summary = {
    service: 'mcpPanel',
    command: 'mcp',
    commands: ctx.commands.list(agent).map(entry => entry.name),
    tools: ctx.tools.getAll().map(tool => tool.name),
  }
  process.stdout.write(`DSH_LOADER_RESULT ${JSON.stringify(summary)}\n`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
} finally {
  await ctx.fiber.dispose()
}

/**
 * Re-throw the first FAILED loader row's error.
 *
 * `cordis-plugin-loader` 1.0.6 dropped the failure surface `await()` had in
 * 1.0.4: the old body collected `entry._await()` outcomes and threw the single
 * failure (or an AggregateError), while 1.0.6's body only loops over
 * `_initTask || fiber.inertia` and returns as soon as there is no pending task
 * — so a row whose `apply` threw no longer makes `await()` reject, and a
 * negative composition regression silently reports the downstream symptom
 * ("mcpPanel service is missing") instead of the real reason. Walking the
 * entries restores that reason without depending on the resurrected API.
 *
 * `DSH_LOADER_RUNNER_NO_RETHROW=1` disables it for re-measurement only.
 */
function rethrowFirstFailedRow() {
  if (process.env.DSH_LOADER_RUNNER_NO_RETHROW === '1') return
  const failed = []
  for (const entry of ctx.loader.entries()) {
    const fiber = entry?.fiber
    // FiberState.FAILED === 3 (const enum, erased at runtime). A failed row keeps no
    // `fiber.error` on this line, so the reason is recovered from the row's own log records.
    if (fiber?.state === 3) failed.push(capturedErrors.shift() ?? new Error(`loader row ${String(entry?.options?.name ?? '?')} failed`))
  }
  if (failed.length === 1) throw failed[0]
  if (failed.length > 1) throw new AggregateError(failed, 'loader fibers failed')
}
