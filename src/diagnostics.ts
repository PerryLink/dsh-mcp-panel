/**
 * Health-check suggestion mapping for the MCP console. Pure derivation from
 * observable facts — the upstream `mcp/status` error text (already sanitized),
 * the connection phase, the reconnect budget, and the cordis fiber phase.
 *
 * Honest boundaries, by design:
 * - The official client does not expose child-process exit codes or stderr
 *   tails yet; those fields are PROPOSED upstream (`exitCode`/`stderrTail` in
 *   `upstream.ts`, `docs/upstream-proposal.md` in deepseek-harness). Until
 *   upstream ships them the console labels them "pending upstream support"
 *   instead of inventing values.
 * - Every suggestion below is DERIVED from error-text patterns, so it is
 *   prefixed as a suggestion, never asserted as the failure cause.
 *
 * @module dsh-mcp-panel/diagnostics
 */

import type {
  McpConnectionFailure,
  McpConnectionPhase,
  McpConnectionWaitReason,
  McpFiberPhase,
  McpTransport,
} from './wire.ts'

/** Stable suggestion codes; every surface localizes them by key. */
export type McpSuggestionCode =
  | 'command-not-found'
  | 'command-spawn-failed'
  | 'connection-refused'
  | 'connection-dropped'
  | 'timeout'
  | 'dns'
  | 'auth-401'
  | 'auth-403'
  | 'path-404'
  | 'rate-limit'
  | 'permission'
  | 'reconnect-exhausted'
  | 'reconnect-waiting'
  | 'reconnect-disabled'
  | 'waiting-credentials'
  | 'oauth-missing'
  | 'oauth-expired'
  | 'oauth-binding'
  | 'oauth-rejected'
  | 'oauth-scope'
  | 'cleanup-failed'
  | 'generation-unclosed'
  | 'entry-failed'

/** One derived health suggestion. */
export interface McpDiagnostic {
  /** Localization code (locale keys `diag_<code>`). */
  code: McpSuggestionCode
  /** English fallback text, always renderable. */
  text: string
}

/** Observable facts the derivation reads. */
export interface McpHealthFacts {
  /** Sanitized last upstream error, or null. */
  lastError: string | null
  /** Upstream connection phase. */
  phase: McpConnectionPhase
  /** Terminal failure reason from the official manager, or null. */
  failure: McpConnectionFailure | null
  /** Why an OAuth server awaits authorization, or null. */
  waitingReason: McpConnectionWaitReason | null
  /** Current outage attempt (-1 = unknown). */
  attempt: number
  /** Reconnect budget (-1 = unknown). */
  maxAttempts: number
  /** Cordis fiber phase of the row. */
  fiberPhase: McpFiberPhase
  /** Declared transport. */
  transport: McpTransport
  /** Passive-probe reachability (null = never probed). */
  probeState: 'reachable' | 'unreachable' | null
  /** Whether the entry is effectively disabled. */
  enabled: boolean
}

/** Error-text patterns → suggestion code (first match wins). */
const PATTERNS: ReadonlyArray<{ readonly pattern: RegExp; readonly code: McpSuggestionCode; readonly text: string }> = [
  {
    pattern: /ENOENT|not recognized as (?:an internal|a cmdlet)|command not found|No such file or directory/iu,
    code: 'command-not-found',
    text: 'The configured command was not found — install the package or fix the executable path in the server config.',
  },
  { pattern: /spawn|child process|process exited/iu, code: 'command-spawn-failed', text: 'The server process failed to start or exited — check the command line, its arguments, and the server\'s own logs.' },
  { pattern: /ECONNREFUSED|connection refused/iu, code: 'connection-refused', text: 'The server refused the connection — start the server or check the host/port in the URL.' },
  { pattern: /ECONNRESET|EPIPE|socket hang up|connection reset/iu, code: 'connection-dropped', text: 'The connection dropped mid-session — the server may have crashed or restarted.' },
  { pattern: /ETIMEDOUT|timed? ?out|timeout|AbortError/iu, code: 'timeout', text: 'A request timed out — the server may be overloaded, or the URL may be wrong. Check toolCallTimeoutMs if calls are slow.' },
  { pattern: /ENOTFOUND|EAI_AGAIN|getaddrinfo|name resolution/iu, code: 'dns', text: 'The server hostname did not resolve — check the DNS name in the URL and the network.' },
  { pattern: /\b401\b|unauthorized/iu, code: 'auth-401', text: 'The server rejected the credentials (HTTP 401) — check the Authorization header or token.' },
  { pattern: /\b403\b|forbidden/iu, code: 'auth-403', text: 'The server denied access (HTTP 403) — the credential is valid but lacks permission.' },
  { pattern: /\b404\b|not found/iu, code: 'path-404', text: 'The endpoint path returned 404 — check the URL path (e.g. /mcp).' },
  { pattern: /\b429\b|rate limit/iu, code: 'rate-limit', text: 'The server rate-limited the client — wait, or reduce the reconnect/request rate.' },
  { pattern: /EACCES|EPERM|permission denied|not permitted/iu, code: 'permission', text: 'A permission error occurred — check file permissions, PATH access, and whether the command is executable.' },
]

/**
 * Derive health suggestions from observable facts. Missing facts produce an
 * empty list, never a fabricated diagnosis; when a passive probe shows the
 * endpoint unreachable that fact is stated directly.
 *
 * @param facts - the observable facts (see {@link McpHealthFacts}).
 * @returns derived suggestions in deterministic order.
 */
export function diagnoseServer(facts: McpHealthFacts): McpDiagnostic[] {
  const suggestions: McpDiagnostic[] = []
  if (facts.lastError !== null && facts.lastError !== '') {
    for (const { pattern, code, text } of PATTERNS) {
      if (pattern.test(facts.lastError)) {
        suggestions.push({ code, text })
        break
      }
    }
  }
  const seen = new Set(suggestions.map(suggestion => suggestion.code))
  const push = (code: McpSuggestionCode, text: string): void => {
    if (seen.has(code)) return
    seen.add(code)
    suggestions.push({ code, text })
  }
  if (facts.failure === 'reconnect-disabled') {
    push('reconnect-disabled', 'The connection was lost and automatic reconnect is disabled — fix the cause, then restart the server.')
  } else if (facts.failure === 'cleanup') {
    push('cleanup-failed', 'Cleanup of the old connection did not complete — restart the Host before trying again.')
  } else if (facts.failure === 'unclosed-generation') {
    push('generation-unclosed', 'Transport closure or local cleanup was not confirmed — restart the Host before trying again.')
  }
  if (facts.waitingReason !== null) {
    const waiting = {
      missing: { code: 'oauth-missing', text: 'This server has no saved OAuth grant — authorize it in the MCP account flow.' },
      expired: { code: 'oauth-expired', text: 'The saved OAuth grant expired and cannot refresh — authorize the server again.' },
      binding: { code: 'oauth-binding', text: 'The saved OAuth grant no longer matches the server URL or OAuth settings — authorize it again.' },
      rejected: { code: 'oauth-rejected', text: 'The authorization server or MCP server rejected the token — authorize it again.' },
      scope: { code: 'oauth-scope', text: 'The server requires a scope the saved grant lacks — authorize it again with the requested scope.' },
    } as const
    push(waiting[facts.waitingReason].code, waiting[facts.waitingReason].text)
  } else if (facts.phase === 'waiting-authorization') {
    push('oauth-missing', 'This OAuth server is waiting for explicit authorization.')
  }
  if (facts.phase === 'waiting-credentials') {
    push('waiting-credentials', 'A configured credential reference is missing — add the credential, then the server retries automatically.')
  }
  if (facts.phase === 'exhausted' || (facts.attempt >= 0 && facts.maxAttempts > 0 && facts.attempt >= facts.maxAttempts)) {
    suggestions.push({
      code: 'reconnect-exhausted',
      text: 'The reconnect budget is exhausted and the client has given up — fix the root cause, then restart the server or reload the row.',
    })
  } else if (facts.phase === 'waiting') {
    push('reconnect-waiting', 'The client is waiting in reconnect backoff — it will retry automatically; fix the root cause to stop the cycle.')
  }
  if (facts.fiberPhase === 'failed') {
    push('entry-failed', 'The cordis row failed to mount — read the loader diagnostics, then fix the row and reload.')
  }
  if (facts.probeState === 'unreachable') {
    push('connection-refused', 'The last connectivity probe could not reach the endpoint — the server may be down or the URL wrong.')
  }
  return suggestions
}
