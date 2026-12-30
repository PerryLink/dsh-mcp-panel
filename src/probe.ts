/**
 * The optional `mcp_probe` tool: a one-shot connectivity probe of one
 * configured MCP server (streamable-http or stdio transport), executed as an
 * UNOWNED background job. Probe results are panel-only — the tool returns
 * just the job id and a pointer to the settings tab, the job carries no
 * owner (so no completion notice is injected into the model), and the panel
 * reads the sanitized snapshot back through `mcpPanel/status`.
 *
 * The stdio probe spawns the configured `command`/`args` with the same
 * `scrubbedParentEnv` base the mcp-client bridge uses (credential-shaped and
 * `DSH_*` names never leak into the child implicitly) plus the row's explicit
 * `env`/`cwd`, and completes one MCP `initialize` handshake over stdin/stdout.
 *
 * @module dsh-mcp-panel/probe
 */

/**
 * Kill a stdio probe child and, on Windows, its whole process tree.
 * `child.kill()` only signals the direct child; MCP servers frequently wrap
 * `npx`/`cmd`, leaving the real server and its descendants alive.
 * @param child - spawned probe child.
 */
function killProcessTree(child: ReturnType<typeof spawn> | undefined): void {
  try {
    if (process.platform === 'win32' && child?.pid !== undefined) {
      execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 10_000 }, () => {})
      return
    }
    child?.kill()
  } catch {
    /* already gone */
  }
}

import { execFile, spawn } from 'node:child_process'
import type { JobHooks, JobOutcome, JobRegistry } from '@deepseek-ai/dsh-jobs'
import { scrubbedParentEnv } from '@deepseek-ai/dsh-subprocess'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { sanitizeError, sanitizeText } from './sanitize.ts'
import type { McpPanelService } from './service.ts'

/** Producer kind; also the job-id prefix. */
export const PROBE_KIND = 'mcp-probe'

declare module '@deepseek-ai/dsh-jobs' {
  interface JobKindMap {
    /** One-shot connectivity probe (streamable-http or stdio; panel-only results). */
    'mcp-probe': 'mcp-probe'
  }
}

/** JSON-RPC MCP initialize protocol version (aligned to MCP 2026-07-28 Streamable HTTP). */
export const MCP_PROTOCOL_VERSION = '2026-07-28' as const
const INITIALIZE_PROTOCOL_VERSION = MCP_PROTOCOL_VERSION

/** Deprecated MCP transports superseded by Streamable HTTP. */
export const DEPRECATED_MCP_TRANSPORTS = ['sse', 'http+sse'] as const

/** Returns true when a configured transport uses the deprecated HTTP+SSE transport. */
export function isDeprecatedMcpTransport(transport: string): boolean {
  const normalized = transport.trim().toLowerCase()
  return normalized === 'sse' || normalized === 'http+sse'
}

/** MCP clientInfo facts; protocol constants, not configuration. Exported so the
 * version-consistency tripwire (`tests/version.spec.ts`) can assert the
 * advertised version tracks the package version. */
export const PROBE_CLIENT_INFO = { name: 'dsh-mcp-panel', version: '0.7.11' }

/** One settled probe: outcome status plus a sanitized one-line detail. */
export interface ProbeOutcome {
  /** How the job ended. */
  status: 'completed' | 'failed'
  /** Sanitized one-line detail (HTTP status, latency, server info, or error). */
  detail: string
}

/** One configured server's probe spec: an HTTP endpoint or a stdio launch. */
export type ProbeTarget =
  | { readonly kind: 'http'; readonly url: string; readonly headers: Readonly<Record<string, string>> }
  | {
      readonly kind: 'stdio'
      readonly command: string
      readonly args: readonly string[]
      readonly env: Readonly<Record<string, string>>
      readonly cwd?: string
    }

/** Display cap for server-reported name/version fields in probe details. */
const DISPLAY_LIMIT = 80

/** Bound on one MCP probe response body read into memory (initialize responses are small). */
export const MAX_PROBE_RESPONSE_BYTES = 256 * 1024

/** Bound one display string so hostile server metadata cannot blow up layouts. */
function boundedDisplay(value: string): string {
  return value.length <= DISPLAY_LIMIT ? value : `${value.slice(0, DISPLAY_LIMIT - 1)}…`
}

/**
 * Read at most maxBytes of a JSON response body. Uses the streaming body when
 * the Response exposes one (real fetch); test doubles that only expose
 * `json()` keep their existing path. Returns undefined when the body is too
 * large or is not JSON.
 */
async function readBoundedJson(response: Response, maxBytes: number): Promise<unknown> {
  const body = response.body
  if (body === undefined || body === null) return await response.json()
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (value === undefined) continue
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        return undefined
      }
      chunks.push(value)
    }
  } catch {
    await reader.cancel().catch(() => {})
    return undefined
  }
  if (chunks.length === 0) return undefined
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  const text = new TextDecoder().decode(merged)
  if (text.trim() === '') return undefined
  return JSON.parse(text) as unknown
}

/**
 * POST one MCP `initialize` request and describe the outcome in one sanitized
 * line. Never sends or echoes credentials: the configured headers are used
 * for the request itself (exactly as the bridge would) and never rendered.
 *
 * @param url - endpoint URL (already parsed by the caller).
 * @param headers - the configured request headers; used, never displayed.
 * @param timeoutMs - probe deadline.
 * @param signal - caller-owned abort (job kill or timeout).
 * @returns the settled probe outcome.
 */
export async function probeEndpoint(
  url: string,
  headers: Readonly<Record<string, string>>,
  timeoutMs: number,
  signal: AbortSignal,
): Promise<ProbeOutcome> {
  const started = Date.now()
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': INITIALIZE_PROTOCOL_VERSION,
        ...headers,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: INITIALIZE_PROTOCOL_VERSION,
          capabilities: {},
          clientInfo: PROBE_CLIENT_INFO,
        },
      }),
      signal,
    })
    const ms = Date.now() - started
    if (!response.ok) {
      return { status: 'failed', detail: `HTTP ${response.status} ${response.statusText} (${ms}ms)` }
    }
    let serverInfo: { name?: unknown; version?: unknown } = {}
    try {
      const body = (await readBoundedJson(response, MAX_PROBE_RESPONSE_BYTES)) as { result?: { serverInfo?: { name?: unknown; version?: unknown } } } | undefined
      serverInfo = body?.result?.serverInfo ?? {}
    } catch {
      // A 2xx without a JSON body: connectivity itself succeeded.
    }
    const name = typeof serverInfo.name === 'string' && serverInfo.name !== ''
      ? boundedDisplay(sanitizeText(serverInfo.name))
      : 'unnamed'
    const version = typeof serverInfo.version === 'string' && serverInfo.version !== ''
      ? boundedDisplay(sanitizeText(serverInfo.version))
      : 'unknown version'
    return { status: 'completed', detail: `HTTP ${response.status}, MCP initialize ok (server ${name} ${version}) in ${ms}ms` }
  } catch (error) {
    if (signal.aborted) return { status: 'failed', detail: `timeout after ${timeoutMs}ms or cancelled` }
    return { status: 'failed', detail: sanitizeError(error) }
  }
}

/**
 * Complete one MCP `initialize` handshake over a spawned stdio server's
 * stdin/stdout and describe the outcome in one sanitized line. The child runs
 * under the same `scrubbedParentEnv` base the mcp-client bridge uses —
 * credential-shaped and `DSH_*` parent names never reach it implicitly — plus
 * the row's explicit `env` (merged after the scrub) and optional `cwd`. The
 * child's stderr is consumed and never rendered; the configured `command`/
 * `args` are launch facts, not display content, but any error is sanitized
 * before it lands in the outcome detail.
 *
 * @param target - resolved stdio launch spec.
 * @param timeoutMs - probe deadline.
 * @param signal - caller-owned abort (job kill or timeout).
 * @returns the settled probe outcome.
 */
export function probeStdio(
  target: Extract<ProbeTarget, { kind: 'stdio' }>,
  timeoutMs: number,
  signal: AbortSignal,
): Promise<ProbeOutcome> {
  const started = Date.now()
  return new Promise<ProbeOutcome>((resolve) => {
    let settled = false
    let child: ReturnType<typeof spawn> | undefined
    let buffer = ''
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = (outcome: ProbeOutcome): void => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      killProcessTree(child)
      resolve(outcome)
    }
    timer = setTimeout(() => {
      if (!settled) finish({ status: 'failed', detail: `timeout after ${timeoutMs}ms or cancelled` })
    }, timeoutMs)
    timer.unref?.()
    try {
      child = spawn(target.command, [...target.args], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...scrubbedParentEnv(), ...target.env },
        ...(target.cwd !== undefined && target.cwd !== '' ? { cwd: target.cwd } : {}),
        windowsHide: true,
      })
    } catch (error) {
      finish({ status: 'failed', detail: sanitizeError(error) })
      return
    }
    child.on('error', (error) => finish({ status: 'failed', detail: sanitizeError(error) }))
    child.on('exit', (code, signalName) => {
      if (!settled) {
        finish({ status: 'failed', detail: `process exited before initialize response (code ${code ?? 'null'}${signalName ? `, signal ${signalName}` : ''})` })
      }
    })
    child.stdout?.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8')
      let index: number
      while ((index = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, index).trim()
        buffer = buffer.slice(index + 1)
        if (line === '') continue
        let message: { id?: unknown; result?: { serverInfo?: { name?: unknown; version?: unknown } } } | undefined
        try {
          message = JSON.parse(line) as typeof message
        } catch {
          continue
        }
        if (message !== null && typeof message === 'object' && message.id === 1 && message.result !== undefined) {
          const serverInfo = message.result.serverInfo ?? {}
          const name = typeof serverInfo.name === 'string' && serverInfo.name !== ''
            ? boundedDisplay(sanitizeText(serverInfo.name))
            : 'unnamed'
          const version = typeof serverInfo.version === 'string' && serverInfo.version !== ''
            ? boundedDisplay(sanitizeText(serverInfo.version))
            : 'unknown version'
          finish({ status: 'completed', detail: `MCP initialize ok over stdio (server ${name} ${version}) in ${Date.now() - started}ms` })
          return
        }
      }
    })
    child.stderr?.on('data', () => { /* consumed, never rendered */ })
    signal.addEventListener('abort', () => {
      if (!settled) finish({ status: 'failed', detail: `timeout after ${timeoutMs}ms or cancelled` })
    }, { once: true })
    try {
      child.stdin?.write(`${JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: INITIALIZE_PROTOCOL_VERSION,
          capabilities: {},
          clientInfo: PROBE_CLIENT_INFO,
        },
      })}\n`)
    } catch { /* the exit/error paths settle the outcome */ }
  })
}

/**
 * Create the background-job hooks for one probe: cancel aborts the fetch (or
 * the spawned child), the outcome settles `done` with sanitized detail only.
 *
 * @param target - resolved probe spec (http endpoint or stdio launch).
 * @param timeoutMs - probe deadline.
 * @returns the registry hooks.
 */
export function probeJob(target: ProbeTarget, timeoutMs: number): JobHooks {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  timer.unref?.()
  const done: Promise<JobOutcome> = (target.kind === 'stdio'
    ? probeStdio(target, timeoutMs, controller.signal)
    : probeEndpoint(target.url, target.headers, timeoutMs, controller.signal))
    .then(outcome => ({ ...outcome }))
    .finally(() => { clearTimeout(timer) })
  return {
    cancel: () => { controller.abort() },
    done,
  }
}

/**
 * Build the `mcp_probe` tool definition.
 *
 * @param service - panel service (server lookup + snapshot for panel display).
 * @param jobs - background-job registry the probe runs on.
 * @param timeoutMs - per-probe deadline.
 * @returns the registration-ready definition.
 */
export function mcpProbeTool(service: McpPanelService, jobs: JobRegistry, timeoutMs: number): ToolDefinition {
  return defineTool({
    name: 'mcp_probe',
    description: 'Run a one-shot connectivity probe of a configured MCP server (streamable-http or stdio) as a background job. '
      + 'Results appear in the MCP settings panel only — they are not injected into model context.',
    parameters: {
      server: {
        type: 'string',
        required: true,
        description: 'serverName of a configured MCP server (see /mcp for the list); streamable-http and stdio transports are both supported.',
      },
    },
    isConcurrencySafe: () => true,
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          jobId: { type: 'string', required: true },
          note: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: `Probe started (background job ${value.jobId}). Read the result in the MCP panel: Plugins → MCP.`,
      }],
    },
    async execute(args) {
      // The service resolves both manager-owned entries (through the official
      // manager probe) and standalone client rows, in the same priority the
      // snapshot uses. The old tool-local lookup only understood Loader rows.
      const hooks = service.probeJobHooks(args.server, timeoutMs)
      const jobId = jobs.start({
        kind: PROBE_KIND,
        label: `mcp_probe ${args.server}`,
        // Unowned: no model completion notice, readable by the panel only.
        run: () => hooks,
      })
      return {
        jobId,
        note: 'Probe results are panel-only: Plugins → MCP.',
      }
    },
  })
}
