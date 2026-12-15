/** The MCP management console tab: server cards, CRUD editor, trial console, capabilities, probes. */

import { useEffect, useId, useState, type ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { filterServers, emptyStateOf, presentMcpPanel, probeBadge, summarizePanel, type BadgeTone, type PresentedServerRow } from './present.ts'
import { ServerEditor } from './ServerEditor.tsx'
import { ManagerServerEditor } from './ManagerServerEditor.tsx'
import { TrialConsole } from './TrialConsole.tsx'
import type {
  McpPanelSnapshot,
  ManagerPreview,
  ManagerWriteResult,
  CredentialStoreResult,
  McpAuthorizationView,
  McpProbeView,
  McpServerView,
  McpTrialResultWire,
  PatchOpenResult,
  PatchPreview,
  PatchWriteResult,
  ProbeStarted,
  RestartResult,
  ServerActionResult,
} from '../wire.ts'

/** Registration-side injected face: the console RPCs (RemoteResult already unwrapped). */
export interface McpPanelTabInjected {
  /** Read the current Host snapshot. */
  status: () => Promise<McpPanelSnapshot>
  /** Start a one-shot probe of one streamable-http server (panel-only result). */
  probe: (serverName: string) => Promise<ProbeStarted>
  /** Rebuild one manager-owned server. */
  restart: (serverName: string) => Promise<RestartResult>
  /** Follow the manager's change stream; returns a disposer. */
  watchManager?: (onChange: () => void) => () => void
  /** Render one CRUD operation as its patch fragment (no write). */
  previewPatch: (opJson: string) => Promise<PatchPreview>
  /** Token-bound, consent-gated append of one CRUD operation to the profile patch layer. */
  writePatch: (opJson: string, token: string) => Promise<PatchWriteResult>
  /** Review one manager `config.servers` operation without writing. */
  previewManager: (opJson: string) => Promise<ManagerPreview>
  /** Apply one reviewed manager operation through official Settings. */
  writeManager: (opJson: string, token: string, revision: number) => Promise<ManagerWriteResult>
  /** Start explicit manager OAuth authorization. */
  startAuthorization: (serverName: string) => Promise<McpAuthorizationView | null>
  /** Cancel one in-flight manager authorization attempt. */
  cancelAuthorization: (serverName: string, attemptId: string) => Promise<ServerActionResult>
  /** Sign out of a manager OAuth server. */
  signOut: (serverName: string) => Promise<ServerActionResult>
  /** Store one credential for manager env/header templates. */
  storeCredential: (ref: string, value: string) => Promise<CredentialStoreResult>
  /** Open the MCP config file (profile layer, else the global layer) in the platform opener. */
  openPatchFile: () => Promise<PatchOpenResult>
  /** Trial-call one tool through the official pipeline. */
  callTool: (requestJson: string) => Promise<McpTrialResultWire>
}

/** Full component props assembled by the Settings slot renderer. */
export type McpPanelTabProps =
  PropsRuntime<'plugins.tab'>
  & PropsLocale<'settings.mcpPanel'>
  & InjectFace<McpPanelTabInjected>

type ViewState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'ready'; readonly snapshot: McpPanelSnapshot }

/** One resources-browse outcome per server card. */
type ResourceBrowseState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'done'; readonly result: McpTrialResultWire }

/** Pretty-print one result JSON; unparseable (truncated) text renders raw. */
function prettyResultJson(json: string): string {
  try {
    return JSON.stringify(JSON.parse(json), null, 2)
  } catch {
    return json
  }
}

/** Render one resources-browse outcome (loading / error / done). */
function resourceBrowseBlock(state: ResourceBrowseState | undefined, t: McpPanelTabProps['t']): ReactNode {
  if (state === undefined) return null
  if (state.kind === 'loading') return <p className="dmcp-status">{t('trialRunning')}</p>
  if (state.kind === 'error') return <p className="dmcp-error-text" role="alert">{state.message}</p>
  return (
    <div className="dmcp-trial-result">
      <p className="dmcp-trial-meta">
        <span>{t('trialDuration').replace('{ms}', String(state.result.durationMs))}</span>
        {state.result.truncated ? <span className="dmcp-warn-text">{t('trialTruncated')}</span> : null}
      </p>
      <pre className="dmcp-fragment dmcp-trial-json">{prettyResultJson(state.result.resultJson)}</pre>
    </div>
  )
}

/** Localized label for one server badge code. */
function badgeLabel(row: PresentedServerRow, t: McpPanelTabProps['t']): string {
  switch (row.badge) {
    case 'disabled': return t('statusDisabled')
    case 'failed':
      return row.view.phase === 'failed' && row.view.failure !== 'load' && row.view.failure !== 'cleanup'
        ? t('statusConnectionFailed')
        : t('statusFailed')
    case 'connecting': return t('statusConnecting')
    case 'connected': return t('statusConnected')
    case 'waiting': return t('statusWaiting')
    case 'waiting-credentials': return t('statusWaitingCredentials')
    case 'waiting-authorization': return t('statusWaitingAuthorization')
    case 'exhausted': return t('statusExhausted')
    case 'disposed': return t('statusDisposed')
    default: return t('statusUnknown')
  }
}

/** Localized label for one server data source. */
function sourceLabel(source: McpServerView['source'], t: McpPanelTabProps['t']): string {
  switch (source) {
    case 'manager': return t('sourceManager')
    case 'loader': return t('sourceLoader')
    default: return t('sourceRegistry')
  }
}

/** Localized label for one probe badge code. */
function probeLabel(badge: ReturnType<typeof probeBadge>['badge'], t: McpPanelTabProps['t']): string {
  switch (badge) {
    case 'running': return t('probeRunning')
    case 'completed': return t('probeCompleted')
    case 'failed': return t('probeFailed')
    case 'killed': return t('probeKilled')
    case 'stopping': return t('probeStopping')
    default: return t('probeUnknown')
  }
}

/** Local wall-clock range for one probe row; component-layer formatting only. */
function formatProbeTime(view: McpProbeView): string {
  const format = (ms: number): string => new Date(ms).toLocaleTimeString(undefined, { hour12: false })
  const start = format(view.startedAt)
  return view.finishedAt === null ? start : `${start}–${format(view.finishedAt)}`
}

/** Localized text for one diagnostic code (fallback: the wire's English text). */
function diagnosticText(code: string, text: string, t: McpPanelTabProps['t']): string {
  const key = `diag_${code.replace(/-([a-z])/gu, (_, letter: string) => letter.toUpperCase())}`
  const candidate = (t as unknown as (key: string) => string)(key)
  return candidate === key ? text : candidate
}

/** Localized code-bearing label with an English fallback (unknown code never throws). */
function dynamicLabel(t: McpPanelTabProps['t'], key: string, fallback: string): string {
  const candidate = (t as unknown as (key: string) => string)(key)
  return candidate === key ? fallback : candidate
}

/** Render the MCP management console tab. */
export function McpPanelTab({
  status, probe, restart, watchManager,
  previewPatch, writePatch, previewManager, writeManager,
  startAuthorization, cancelAuthorization, signOut,
  storeCredential,
  openPatchFile, callTool, t,
}: McpPanelTabProps): ReactNode {
  const listId = useId()
  const [request, setRequest] = useState(0)
  // Expanded card set: multiple cards may be open at once, so "expand all"
  // and "collapse all" can act on the whole (filtered) list.
  const [expanded, setExpanded] = useState<Record<string, true>>({})
  const [probeError, setProbeError] = useState<string | null>(null)
  const [restarting, setRestarting] = useState<string | null>(null)
  const [restartError, setRestartError] = useState<{ readonly serverName: string; readonly message: string } | null>(null)
  const [state, setState] = useState<ViewState>({ status: 'loading' })
  // Per-card tool filter: one query per server so expanding two cards at once
  // never filters one card by the other card's search text.
  const [toolQueries, setToolQueries] = useState<Record<string, string>>({})
  // Server search across names and display targets; filters the card list only.
  const [serverQuery, setServerQuery] = useState('')
  // CRUD editor state: null = closed; { view: null } = add mode.
  const [editor, setEditor] = useState<{ readonly entryId: string; readonly view: McpServerView['config'] } | { readonly entryId: ''; readonly view: null } | null>(null)
  const [managerEditor, setManagerEditor] = useState<{ readonly mode: 'add' | 'edit'; readonly view: McpServerView['config'] } | null>(null)
  // Armed removal (a disable-patch write) per server namespace.
  const [removeArm, setRemoveArm] = useState<string | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)
  const [managerRemoveArm, setManagerRemoveArm] = useState<string | null>(null)
  const [managerBusy, setManagerBusy] = useState<string | null>(null)
  const [authBusy, setAuthBusy] = useState<string | null>(null)
  const [authError, setAuthError] = useState<{ readonly serverName: string; readonly message: string } | null>(null)
  const [signOutArm, setSignOutArm] = useState<string | null>(null)
  const [restartAllArm, setRestartAllArm] = useState(false)
  const [restartAllError, setRestartAllError] = useState<string | null>(null)
  const [diagnosticsNotice, setDiagnosticsNotice] = useState<string | null>(null)
  const [managerActionError, setManagerActionError] = useState<{ readonly serverName: string; readonly message: string } | null>(null)
  // Resources browser state: per-server URI input + last browse outcome.
  const [resourceUri, setResourceUri] = useState<Record<string, string>>({})
  const [resourceState, setResourceState] = useState<Record<string, ResourceBrowseState>>({})
  // Open-config-file action outcome: null = idle.
  const [openState, setOpenState] = useState<{ readonly kind: 'busy' } | { readonly kind: 'error'; readonly message: string } | { readonly kind: 'done'; readonly file: string } | null>(null)

  /** Browse one server's resources through the OFFICIAL shared tools. */
  const runResource = (serverName: string, toolName: string, argsJson: string): void => {
    setResourceState(current => ({ ...current, [serverName]: { kind: 'loading' } }))
    void Promise.resolve().then(() => callTool(JSON.stringify({ serverName, toolName, argsJson }))).then(
      (outcome) => { setResourceState(current => ({ ...current, [serverName]: { kind: 'done', result: outcome } })) },
      (failure: unknown) => {
        setResourceState(current => ({ ...current, [serverName]: { kind: 'error', message: failure instanceof Error ? failure.message : String(failure) } }))
      },
    )
  }

  const reload = (): void => {
    setRequest(value => value + 1)
  }

  /** Preview and then apply one manager row operation through Settings. */
  const runManagerOperation = (serverName: string, opJson: string, onSuccess?: () => void): void => {
    setManagerActionError(null)
    setManagerBusy(serverName)
    void Promise.resolve()
      .then(() => previewManager(opJson))
      .then(preview => writeManager(opJson, preview.token, preview.revision))
      .then(
        () => {
          setManagerBusy(null)
          onSuccess?.()
          reload()
        },
        (error: unknown) => {
          setManagerBusy(null)
          setManagerActionError({
            serverName,
            message: error instanceof Error ? error.message : String(error),
          })
        },
      )
  }

  /** Open an OAuth page in a new tab; the Host generated and owns the URL. */
  const openAuthorizationPage = (url: string | null): void => {
    if (url !== null && url !== '') window.open(url, '_blank', 'noopener,noreferrer')
  }

  /** Start explicit OAuth authorization and open the Host-provided browser page once. */
  const runAuthorizationStart = (serverName: string): void => {
    setAuthError(null)
    setAuthBusy(serverName)
    void Promise.resolve().then(() => startAuthorization(serverName)).then(
      (result) => {
        setAuthBusy(null)
        openAuthorizationPage(result?.authorizationUrl ?? null)
        reload()
      },
      (error: unknown) => {
        setAuthBusy(null)
        setAuthError({ serverName, message: error instanceof Error ? error.message : String(error) })
      },
    )
  }

  /** Cancel one selected authorization attempt. */
  const runAuthorizationCancel = (serverName: string, attemptId: string): void => {
    setAuthError(null)
    setAuthBusy(serverName)
    void Promise.resolve().then(() => cancelAuthorization(serverName, attemptId)).then(
      () => { setAuthBusy(null); reload() },
      (error: unknown) => {
        setAuthBusy(null)
        setAuthError({ serverName, message: error instanceof Error ? error.message : String(error) })
      },
    )
  }

  /** Sign out of one manager OAuth server after the inline confirmation. */
  const runAuthorizationSignOut = (serverName: string): void => {
    setAuthError(null)
    setAuthBusy(serverName)
    void Promise.resolve().then(() => signOut(serverName)).then(
      () => { setAuthBusy(null); setSignOutArm(null); reload() },
      (error: unknown) => {
        setAuthBusy(null)
        setAuthError({ serverName, message: error instanceof Error ? error.message : String(error) })
      },
    )
  }

  /** Probe every visible configured server (manager and standalone). */
  const runProbeAll = (): void => {
    const targets = visibleServers
      .map(row => row.view)
      .filter(view => view.source !== 'registry' && view.transport !== 'unknown')
    if (targets.length === 0) return
    setProbeError(null)
    void Promise.allSettled(targets.map(view => probe(view.serverName))).then((settled) => {
      const failure = settled.find(result => result.status === 'rejected')
      if (failure?.status === 'rejected') {
        const reason = failure.reason
        setProbeError(reason instanceof Error ? reason.message : String(reason))
      }
      reload()
    })
  }

  /** Restart every visible manager config.servers entry after confirmation. */
  const runRestartAll = (): void => {
    const targets = visibleServers
      .map(row => row.view)
      .filter(view => view.source === 'manager' && view.managerEntrySource === 'config')
    if (targets.length === 0) {
      setRestartAllArm(false)
      return
    }
    setRestartAllError(null)
    void Promise.allSettled(targets.map(view => restart(view.serverName))).then((settled) => {
      const failure = settled.find(result => result.status === 'rejected')
      if (failure?.status === 'rejected') {
        const reason = failure.reason
        setRestartAllError(reason instanceof Error ? reason.message : String(reason))
        reload()
        return
      }
      setRestartAllArm(false)
      reload()
    })
  }

  /** Copy a secret-free diagnostic summary; config values never enter the snapshot. */
  const copyDiagnostics = (): void => {
    setDiagnosticsNotice(null)
    const summary = {
      schema: 'dsh-mcp-panel/diagnostics@v1',
      generatedAt: new Date().toISOString(),
      observed: model?.observed ?? false,
      sources: model?.sources,
      servers: model?.servers.map(row => ({
        serverName: row.view.serverName,
        source: row.view.source,
        managerEntrySource: row.view.managerEntrySource,
        transport: row.view.transport,
        enabled: row.view.enabled,
        configured: row.view.configured,
        phase: row.view.phase,
        failure: row.view.failure,
        waitingReason: row.view.waitingReason,
        authorizationPhase: row.view.authorization?.phase ?? null,
        authorizationError: row.view.authorization?.lastError ?? null,
        reconnectCount: row.view.reconnectCount,
        lastError: row.view.lastError,
        diagnostics: row.view.diagnostics,
      })) ?? [],
    }
    const text = JSON.stringify(summary, null, 2)
    const clipboard = navigator.clipboard
    if (clipboard === undefined) {
      setDiagnosticsNotice(t('copyFailed').replace('{message}', 'clipboard unavailable'))
      return
    }
    void clipboard.writeText(text).then(
      () => { setDiagnosticsNotice(t('diagnosticsCopied')) },
      (failure: unknown) => { setDiagnosticsNotice(t('copyFailed').replace('{message}', failure instanceof Error ? failure.message : String(failure))) },
    )
  }

  useEffect(() => {
    let current = true
    void Promise.resolve().then(() => status()).then(
      (snapshot) => { if (current) setState({ status: 'ready', snapshot }) },
      (error: unknown) => {
        if (current) {
          setState({ status: 'error', message: error instanceof Error ? error.message : String(error) })
        }
      },
    )
    return () => { current = false }
  }, [status, request])

  // Follow the official manager stream so connection facts stay live even
  // when refreshIntervalMs is 0. The stream itself is owner-only; a viewer's
  // failed stream leaves the polling path and the last snapshot intact.
  useEffect(() => {
    if (watchManager === undefined) return undefined
    return watchManager(() => {
      if (!document.hidden) reload()
    })
  }, [watchManager])

  // Optional polling: the host suggests an interval through the snapshot
  // (0 = on demand only). Errors during polling keep the last good snapshot.
  // Polling pauses while the document is hidden and refreshes immediately on
  // becoming visible again, so background tabs neither spin nor show stale data.
  const intervalMs = state.status === 'ready' ? state.snapshot.refreshIntervalMs : 0
  useEffect(() => {
    if (intervalMs <= 0) return undefined
    const tick = (): void => { if (!document.hidden) reload() }
    const timer = setInterval(tick, intervalMs)
    const onVisible = (): void => { if (!document.hidden) reload() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])

  const model = state.status === 'ready' ? presentMcpPanel(state.snapshot) : undefined
  const emptyState = state.status === 'ready' ? emptyStateOf(state.snapshot) : 'none'
  const visibleServers = model !== undefined ? filterServers(model.servers, serverQuery) : []
  const summary = model !== undefined ? summarizePanel(visibleServers) : null
  const summaryText = summary === null ? '' : t('summary')
    .replace('{total}', String(summary.total))
    .replace('{connected}', String(summary.connected))
    .replace('{errored}', String(summary.errored))
  const probeRunning = model !== undefined && model.probes.some(probeRow => probeRow.view.status === 'running')
  // While a probe runs, poll on a short fixed cadence so the probe row (and
  // the disabled probe button) settles even when refreshIntervalMs is 0.
  useEffect(() => {
    if (!probeRunning) return undefined
    const timer = setInterval(() => { if (!document.hidden) reload() }, 1500)
    return () => { clearInterval(timer) }
  }, [probeRunning])

  const retry = (): void => {
    setState({ status: 'loading' })
    reload()
  }

  return (
    <div className="dmcp-section" data-dsh-mcp-panel="" aria-busy={state.status === 'loading'}>
      {state.status === 'loading' ? <p className="dmcp-status">{t('loading')}</p> : null}
      {state.status === 'error' ? (
        <div className="dmcp-failure">
          <p role="alert">{t('error')}</p>
          <p className="dmcp-failure-detail">{state.message}</p>
          <button type="button" onClick={retry}>{t('retry')}</button>
        </div>
      ) : null}
      {model !== undefined ? (
        <div className="dmcp-panel">
          {model.empty ? (
            <p className="dmcp-status">{emptyState === 'manager-unreadable' ? t('emptyManagerUnreadable') : t('empty')}</p>
          ) : (
            <>
              <h3 className="dmcp-heading">{t('servers')}</h3>
              <p className="dmcp-summary">{summaryText}</p>
              <div className="dmcp-toolbar">
                <input
                  type="search"
                  className="dmcp-tool-filter dmcp-server-filter"
                  value={serverQuery}
                  placeholder={t('filterServers')}
                  aria-label={t('filterServers')}
                  onChange={(event) => { setServerQuery(event.currentTarget.value) }}
                />
                <button
                  type="button"
                  className="dmcp-action"
                  onClick={() => {
                    setExpanded(Object.fromEntries(visibleServers.map(row => [row.view.serverName, true] as const)))
                  }}
                >
                  {t('expandAll')}
                </button>
                <button type="button" className="dmcp-action" onClick={() => { setExpanded({}) }}>{t('collapseAll')}</button>
              </div>
              {visibleServers.length === 0 ? <p className="dmcp-status">{t('noMatch')}</p> : null}
              <ul className="dmcp-cards">
                {visibleServers.map((row) => {
                  const open = expanded[row.view.serverName] === true
                  const detailId = `${listId}-${encodeURIComponent(row.view.serverName)}`
                  const toolQuery = toolQueries[row.view.serverName] ?? ''
                  const rowProbeRunning = model.probes.some(
                    probeRow => probeRow.view.status === 'running' && probeRow.view.serverName === row.view.serverName,
                  )
                  const contextChars = row.view.tools.reduce((total, tool) => total + tool.schemaChars, 0)
                  const advertisedTools = row.view.advertisedTools ?? []
                  return (
                    <li className="dmcp-card" key={row.view.serverName} data-mcp-server={row.view.serverName} data-open={open ? 'true' : undefined}>
                      <button
                        type="button"
                        className="dmcp-card-content"
                        aria-expanded={open}
                        aria-controls={detailId}
                        onClick={() => {
                          setExpanded((current) => {
                            const next = { ...current }
                            if (next[row.view.serverName] === true) delete next[row.view.serverName]
                            else next[row.view.serverName] = true
                            return next
                          })
                        }}
                      >
                        <strong className="dmcp-card-title">{row.view.serverName}</strong>
                        <span className="dmcp-card-trailing">
                          {row.view.probeState !== null ? (
                            <Badge
                              tone={row.view.probeState === 'reachable' ? 'ok' : 'error'}
                              label={row.view.probeState === 'reachable' ? t('probeReachable') : t('probeUnreachable')}
                            />
                          ) : null}
                          <Badge tone={row.tone} label={badgeLabel(row, t)} />
                          <span className="dmcp-tool-count">
                            {row.view.toolCount} {t('tools')}
                          </span>
                        </span>
                      </button>
                      {open ? (
                        <div className="dmcp-card-details" id={detailId}>
                          <dl className="dmcp-details">
                            <div><dt>{t('source')}</dt><dd>{sourceLabel(row.view.source, t)}</dd></div>
                            <div><dt>{t('status')}</dt><dd>{badgeLabel(row, t)}</dd></div>
                            {row.hasAttemptBudget ? (
                              <div>
                                <dt>{t('attempt')}</dt>
                                <dd>{row.view.attempt < 0 ? t('none') : row.view.attempt}/{row.view.maxAttempts < 0 ? t('none') : row.view.maxAttempts}</dd>
                              </div>
                            ) : null}
                            <div><dt>{t('reconnects')}</dt><dd>{row.reconnects ?? t('none')}</dd></div>
                            <div><dt>{t('lastError')}</dt><dd className={row.hasError ? 'dmcp-error-text' : undefined}>{row.view.lastError ?? t('none')}</dd></div>
                            <div><dt>{t('fiber')}</dt><dd>{row.view.fiberPhase ?? t('none')}</dd></div>
                            {!row.view.configured ? <div><dt>{t('configured')}</dt><dd className="dmcp-warn-text">{t('removedRecord')}</dd></div> : null}
                            {row.view.failure !== null ? (
                              <div><dt>{t('failure')}</dt><dd className="dmcp-error-text">{dynamicLabel(t, `failure_${row.view.failure}`, row.view.failure)}</dd></div>
                            ) : null}
                            {row.view.waitingReason !== null ? (
                              <div><dt>{t('waitingReason')}</dt><dd>{dynamicLabel(t, `waitingReason_${row.view.waitingReason}`, row.view.waitingReason)}</dd></div>
                            ) : null}
                            {row.view.authorization !== null ? (
                              <div>
                                <dt>{t('authorization')}</dt>
                                <dd>
                                  {dynamicLabel(t, `authPhase_${row.view.authorization.phase}`, row.view.authorization.phase)}
                                  {row.view.authorization.lastError !== null
                                    ? <span className="dmcp-error-text"> — {row.view.authorization.lastError}</span>
                                    : null}
                                </dd>
                              </div>
                            ) : null}
                            {row.view.configuredNote !== null ? <div><dt>{t('configured')}</dt><dd>{row.view.configuredNote}</dd></div> : null}
                            {row.view.tools.length > 0 ? (
                              <div>
                                <dt>{t('contextCost')}</dt>
                                <dd>{t('contextCostValue')
                                  .replace('{chars}', String(contextChars))
                                  .replace('{tokens}', String(Math.ceil(contextChars / 4)))}</dd>
                              </div>
                            ) : null}
                            {row.ageSeconds !== null ? <div><dt>{t('lastEvent')}</dt><dd>{row.ageSeconds}s</dd></div> : null}
                            {row.view.history.length > 0 ? (
                              <div>
                                <dt>{t('history')}</dt>
                                <dd>
                                  <details>
                                    <summary>{t('historyCount').replace('{count}', String(row.view.history.length))}</summary>
                                    <ol className="dmcp-history">
                                      {row.view.history.map((entry, index) => (
                                        <li key={`${entry.at}-${index}`}>
                                          <time dateTime={new Date(entry.at).toISOString()}>{new Date(entry.at).toLocaleTimeString(undefined, { hour12: false })}</time>
                                          {' '}<code>{entry.phase}</code>
                                          {entry.detail !== null ? <span> — {entry.detail}</span> : null}
                                        </li>
                                      ))}
                                    </ol>
                                  </details>
                                </dd>
                              </div>
                            ) : null}
                            {row.view.delayMs !== null ? <div><dt>{t('retryIn')}</dt><dd>{row.view.delayMs} {t('ms')}</dd></div> : null}
                            {row.view.exitCode !== null ? <div><dt>{t('exitCode')}</dt><dd>{row.view.exitCode}</dd></div> : null}
                            {row.view.stderrTail !== null ? <div><dt>{t('stderrTail')}</dt><dd>{row.view.stderrTail}</dd></div> : null}
                          </dl>
                          {row.view.diagnostics.length > 0 ? (
                            <div className="dmcp-health">
                              <p className="dmcp-health-title">{t('healthSuggestions')}</p>
                              <ul className="dmcp-health-list">
                                {row.view.diagnostics.map(diagnostic => (
                                  <li key={diagnostic.code}>{diagnosticText(diagnostic.code, diagnostic.text, t)} <code className="dmcp-diag-code">({diagnostic.code})</code></li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                          {row.view.exitCode === null && row.view.stderrTail === null ? (
                            <p className="dmcp-status">{t('healthPending')}</p>
                          ) : null}
                          <code className="dmcp-target" title={row.view.target}>{row.view.transport} {row.view.target}</code>
                          {row.view.source === 'manager' ? <p className="dmcp-status">{t('managerManaged')}</p> : null}
                          {row.view.source === 'manager' ? (
                            <div className="dmcp-editor-actions">
                              <button
                                type="button"
                                className="dmcp-action"
                                disabled={restarting === row.view.serverName}
                                onClick={() => {
                                  setRestartError(null)
                                  setRestarting(row.view.serverName)
                                  void Promise.resolve().then(() => restart(row.view.serverName)).then(
                                    () => { setRestarting(null); reload() },
                                    (error: unknown) => {
                                      setRestarting(null)
                                      setRestartError({
                                        serverName: row.view.serverName,
                                        message: error instanceof Error ? error.message : String(error),
                                      })
                                    },
                                  )
                                }}
                              >
                                {restarting === row.view.serverName ? t('restartRunning') : t('restart')}
                              </button>
                            </div>
                          ) : null}
                          {restartError?.serverName === row.view.serverName ? (
                            <p className="dmcp-error-text" role="alert">{t('restartFailed').replace('{message}', restartError.message)}</p>
                          ) : null}
                          {row.view.source === 'manager' && row.view.managerEntrySource === 'config' && row.view.config !== null ? (
                            <div className="dmcp-editor-actions">
                              <button
                                type="button"
                                className="dmcp-action"
                                onClick={() => { setEditor(null); setManagerEditor({ mode: 'edit', view: row.view.config }) }}
                              >
                                {t('editServer')}
                              </button>
                              {model.writeEnabled ? (
                                <button
                                  type="button"
                                  className="dmcp-action"
                                  disabled={managerBusy === row.view.serverName}
                                  onClick={() => {
                                    const kind = row.view.enabled ? 'disable' : 'enable'
                                    setManagerRemoveArm(null)
                                    runManagerOperation(row.view.serverName, JSON.stringify({ kind, serverName: row.view.serverName }))
                                  }}
                                >
                                  {row.view.enabled ? t('disableServer') : t('enableServer')}
                                </button>
                              ) : null}
                              {model.writeEnabled ? (
                                <button
                                  type="button"
                                  className="dmcp-action dmcp-danger"
                                  disabled={managerBusy === row.view.serverName}
                                  onClick={() => { setManagerRemoveArm(row.view.serverName); setManagerActionError(null) }}
                                >
                                  {t('removeServer')}
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                          {managerRemoveArm === row.view.serverName && row.view.source === 'manager' && row.view.managerEntrySource === 'config' ? (
                            <div className="dmcp-remove">
                              <p className="dmcp-status">{t('managerRemoveConfirm')}</p>
                              <div className="dmcp-editor-actions">
                                <button
                                  type="button"
                                  className="dmcp-action dmcp-danger"
                                  disabled={managerBusy === row.view.serverName}
                                  onClick={() => {
                                    runManagerOperation(
                                      row.view.serverName,
                                      JSON.stringify({ kind: 'remove', serverName: row.view.serverName }),
                                      () => { setManagerRemoveArm(null) },
                                    )
                                  }}
                                >
                                  {t('confirmWrite')}
                                </button>
                                <button type="button" className="dmcp-action" onClick={() => { setManagerRemoveArm(null) }}>{t('cancel')}</button>
                              </div>
                            </div>
                          ) : null}
                          {managerActionError?.serverName === row.view.serverName ? (
                            <p className="dmcp-error-text" role="alert">{managerActionError.message}</p>
                          ) : null}
                          {row.view.source === 'manager' && row.view.config?.oauth !== null && row.view.config?.oauth !== undefined ? (
                            <div className="dmcp-oauth">
                              {row.view.authorization !== null
                                && (row.view.authorization.phase === 'starting'
                                  || row.view.authorization.phase === 'waiting-browser'
                                  || row.view.authorization.phase === 'exchanging'
                                  || row.view.authorization.phase === 'committing') ? (
                                  <div className="dmcp-editor-actions">
                                    {row.view.authorization.phase === 'waiting-browser' ? (
                                      <button
                                        type="button"
                                        className="dmcp-action"
                                        onClick={() => { openAuthorizationPage(row.view.authorization?.authorizationUrl ?? null) }}
                                      >
                                        {t('oauthOpen')}
                                      </button>
                                    ) : null}
                                    <button
                                      type="button"
                                      className="dmcp-action"
                                      disabled={authBusy === row.view.serverName}
                                      onClick={() => {
                                        const attempt = row.view.authorization
                                        if (attempt !== null) runAuthorizationCancel(row.view.serverName, attempt.id)
                                      }}
                                    >
                                      {t('oauthCancel')}
                                    </button>
                                  </div>
                                ) : (
                                  <div className="dmcp-editor-actions">
                                    {model.writeEnabled ? (
                                      <button
                                        type="button"
                                        className="dmcp-action"
                                        disabled={authBusy === row.view.serverName}
                                        onClick={() => { runAuthorizationStart(row.view.serverName) }}
                                      >
                                        {row.view.phase === 'connected' || row.view.authorization?.phase === 'authorized'
                                          ? t('oauthReauthorize')
                                          : t('oauthAuthorize')}
                                      </button>
                                    ) : null}
                                    {model.writeEnabled && (row.view.phase === 'connected' || row.view.authorization?.phase === 'authorized') ? (
                                      <button
                                        type="button"
                                        className="dmcp-action dmcp-danger"
                                        disabled={authBusy === row.view.serverName}
                                        onClick={() => { setSignOutArm(row.view.serverName) }}
                                      >
                                        {t('oauthSignOut')}
                                      </button>
                                    ) : null}
                                  </div>
                                )}
                              {signOutArm === row.view.serverName ? (
                                <div className="dmcp-remove">
                                  <p className="dmcp-status">{t('oauthSignOutConfirm')}</p>
                                  <div className="dmcp-editor-actions">
                                    <button
                                      type="button"
                                      className="dmcp-action dmcp-danger"
                                      disabled={authBusy === row.view.serverName}
                                      onClick={() => { runAuthorizationSignOut(row.view.serverName) }}
                                    >
                                      {t('confirmWrite')}
                                    </button>
                                    <button type="button" className="dmcp-action" onClick={() => { setSignOutArm(null) }}>{t('cancel')}</button>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                          {authError?.serverName === row.view.serverName ? (
                            <p className="dmcp-error-text" role="alert">{authError.message}</p>
                          ) : null}
                          {row.view.source === 'loader' && row.view.config !== null ? (
                            <div className="dmcp-editor-actions">
                              <button type="button" className="dmcp-action" onClick={() => { setEditor({ entryId: row.view.entryId, view: row.view.config }) }}>
                                {t('editServer')}
                              </button>
                              <button
                                type="button"
                                className="dmcp-action dmcp-danger"
                                onClick={() => { setRemoveArm(row.view.serverName); setRemoveError(null) }}
                              >
                                {t('removeServer')}
                              </button>
                            </div>
                          ) : null}
                          {removeArm === row.view.serverName && row.view.source === 'loader' && row.view.entryId !== '' ? (
                            <div className="dmcp-remove">
                              <p className="dmcp-status">{t('removeConfirm')}</p>
                              {removeError !== null ? <p className="dmcp-error-text" role="alert">{removeError}</p> : null}
                              <div className="dmcp-editor-actions">
                                <button
                                  type="button"
                                  className="dmcp-action dmcp-danger"
                                  onClick={() => {
                                    setRemoveError(null)
                                    const opJson = JSON.stringify({ kind: 'disable', entryId: row.view.entryId, serverName: row.view.serverName })
                                    // Removal is still a two-step write: preview mints the
                                    // one-time token, then the token-bound write requests
                                    // consent. The old "confirmed: true" flag is gone.
                                    void Promise.resolve()
                                      .then(() => previewPatch(opJson))
                                      .then(preview => writePatch(opJson, preview.token))
                                      .then(
                                        () => { setRemoveArm(null); reload() },
                                        (error: unknown) => { setRemoveError(error instanceof Error ? error.message : String(error)) },
                                      )
                                  }}
                                >
                                  {t('confirmWrite')}
                                </button>
                                <button type="button" className="dmcp-action" onClick={() => { setRemoveArm(null) }}>{t('cancel')}</button>
                              </div>
                            </div>
                          ) : null}
                          {row.view.transport !== 'unknown' ? (
                            <button
                              type="button"
                              className="dmcp-probe-now"
                              disabled={rowProbeRunning}
                              onClick={() => {
                                setProbeError(null)
                                void Promise.resolve().then(() => probe(row.view.serverName)).then(
                                  () => { reload() },
                                  (error: unknown) => { setProbeError(error instanceof Error ? error.message : String(error)) },
                                )
                              }}
                            >
                              {rowProbeRunning ? t('probeRunning') : t('probeNow')}
                            </button>
                          ) : null}
                          {row.view.tools.length === 0 ? (
                            <>
                              <p className="dmcp-status">
                                {row.view.toolCount > 0
                                  ? t('noLoadedTools').replace('{count}', String(row.view.toolCount))
                                  : t('noTools')}
                              </p>
                              {advertisedTools.length > 0 ? (
                                <details className="dmcp-tool-schema">
                                  <summary>{t('advertisedTools').replace('{count}', String(advertisedTools.length))}</summary>
                                  <ul className="dmcp-tools">
                                    {advertisedTools.map(name => <li key={name}><code>{name}</code></li>)}
                                  </ul>
                                </details>
                              ) : null}
                            </>
                          ) : (
                            <>
                              <input
                                type="search"
                                className="dmcp-tool-filter"
                                value={toolQuery}
                                placeholder={t('filterTools')}
                                aria-label={t('filterTools')}
                                onChange={(event) => {
                                  // Read the value BEFORE entering the updater:
                                  // React runs updaters during the next render,
                                  // after it has cleared currentTarget.
                                  const value = event.currentTarget.value
                                  setToolQueries(current => ({ ...current, [row.view.serverName]: value }))
                                }}
                              />
                              <ul className="dmcp-tools">
                                {row.view.tools
                                  .filter(tool => toolQuery.trim() === ''
                                    || tool.name.toLocaleLowerCase().includes(toolQuery.trim().toLocaleLowerCase())
                                    || tool.description.toLocaleLowerCase().includes(toolQuery.trim().toLocaleLowerCase()))
                                  .map(tool => (
                                    <li key={tool.name}>
                                      <code>{tool.name}</code>
                                      {tool.description !== '' ? <span className="dmcp-tool-description">{tool.description}</span> : null}
                                    </li>
                                  ))}
                              </ul>
                            </>
                          )}
                          {model.capabilities.resources.available && row.view.source !== 'registry' ? (
                            <div className="dmcp-resources">
                              <p className="dmcp-health-title">{t('resources')} <span className="dmcp-tool-description">{t('resourceHint')}</span></p>
                              <div className="dmcp-editor-actions">
                                <button type="button" className="dmcp-action" onClick={() => { runResource(row.view.serverName, 'list_mcp_resources', '{}') }}>
                                  {t('resourceList')}
                                </button>
                                <button type="button" className="dmcp-action" onClick={() => { runResource(row.view.serverName, 'list_mcp_resource_templates', '{}') }}>
                                  {t('resourceTemplates')}
                                </button>
                                <input
                                  type="text"
                                  className="dmcp-resource-uri"
                                  value={resourceUri[row.view.serverName] ?? ''}
                                  placeholder={t('resourceUri')}
                                  aria-label={t('resourceUri')}
                                  onChange={(event) => {
                                    // Synchronous read: the updater runs after
                                    // React clears the synthetic event.
                                    const value = event.currentTarget.value
                                    setResourceUri(current => ({ ...current, [row.view.serverName]: value }))
                                  }}
                                />
                                <button
                                  type="button"
                                  className="dmcp-action"
                                  disabled={(resourceUri[row.view.serverName] ?? '').trim() === ''}
                                  onClick={() => {
                                    runResource(row.view.serverName, 'read_mcp_resource', JSON.stringify({ uri: (resourceUri[row.view.serverName] ?? '').trim() }))
                                  }}
                                >
                                  {t('resourceRead')}
                                </button>
                              </div>
                              {resourceBrowseBlock(resourceState[row.view.serverName], t)}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          {!model.observed && !model.empty ? <p className="dmcp-derived-note">{t('derivedNote')}</p> : null}
          {probeError !== null ? <p className="dmcp-error-text" role="alert">{t('probeFailedAction')}: {probeError}</p> : null}
          {model.patchFile !== null ? (
            <p className="dmcp-patch-hint">{t('patchHint')} <code>{model.patchFile}</code></p>
          ) : null}

          <div className="dmcp-toolbar">
            <button
              type="button"
              className="dmcp-action"
              disabled={openState?.kind === 'busy'}
              onClick={() => {
                setOpenState({ kind: 'busy' })
                void Promise.resolve().then(() => openPatchFile()).then(
                  (result) => { setOpenState({ kind: 'done', file: result.file }) },
                  (failure: unknown) => { setOpenState({ kind: 'error', message: failure instanceof Error ? failure.message : String(failure) }) },
                )
              }}
            >
              {t('openPatchFile')}
            </button>
            {model.sources.manager === 'service' && model.sources.managerReadable ? (
              <button
                type="button"
                className="dmcp-action"
                onClick={() => { setEditor(null); setManagerEditor({ mode: 'add', view: null }) }}
              >
                {t('addManagerServer')}
              </button>
            ) : null}
            <button type="button" className="dmcp-action" onClick={() => { setManagerEditor(null); setEditor({ entryId: '', view: null }) }}>
              {model.sources.manager === 'service' ? t('addStandaloneServer') : t('addServer')}
            </button>
            <button type="button" className="dmcp-action" onClick={runProbeAll} disabled={probeRunning}>
              {t('probeAll')}
            </button>
            {model.sources.manager === 'service' ? (
              <button
                type="button"
                className="dmcp-action"
                onClick={() => { setRestartAllError(null); setRestartAllArm(true) }}
              >
                {t('restartAll')}
              </button>
            ) : null}
            <button type="button" className="dmcp-action" onClick={copyDiagnostics}>
              {t('copyDiagnostics')}
            </button>
          </div>
          {restartAllArm ? (
            <div className="dmcp-remove">
              <p className="dmcp-status">{t('restartAllConfirm')}</p>
              {restartAllError !== null ? <p className="dmcp-error-text" role="alert">{restartAllError}</p> : null}
              <div className="dmcp-editor-actions">
                <button type="button" className="dmcp-action dmcp-confirm" onClick={runRestartAll}>{t('confirmWrite')}</button>
                <button type="button" className="dmcp-action" onClick={() => { setRestartAllArm(false) }}>{t('cancel')}</button>
              </div>
            </div>
          ) : null}
          {diagnosticsNotice !== null ? <p className="dmcp-notice">{diagnosticsNotice}</p> : null}
          {openState?.kind === 'done' ? <p className="dmcp-notice">{t('openPatchDone').replace('{file}', openState.file)}</p> : null}
          {openState?.kind === 'error' ? (
            <p className="dmcp-error-text" role="alert">
              {openState.message.includes('no MCP config file to open')
                ? t('openPatchFileUnknown')
                : t('openPatchFileFailed').replace('{message}', openState.message)}
            </p>
          ) : null}
          {editor !== null ? (
            <ServerEditor
              t={t}
              view={editor.view}
              entryId={editor.entryId}
              writeEnabled={model.writeEnabled}
              actions={{ previewPatch, writePatch }}
              onClose={() => { setEditor(null); reload() }}
              onWritten={() => { reload() }}
            />
          ) : null}
          {managerEditor !== null ? (
            <ManagerServerEditor
              t={t}
              mode={managerEditor.mode}
              view={managerEditor.view}
              writeEnabled={model.writeEnabled}
              actions={{ previewManager, writeManager, storeCredential }}
              onClose={() => { setManagerEditor(null); reload() }}
              onWritten={() => { reload() }}
            />
          ) : null}

          <TrialConsole
            t={t}
            servers={model.servers.map(row => row.view)}
            policy={state.status === 'ready' ? state.snapshot.trial : { enabled: false, timeoutMs: 0, maxResultChars: 0 }}
            callTool={callTool}
          />

          <div className="dmcp-capabilities">
            <h3 className="dmcp-heading">{t('capabilities')}</h3>
            <ul className="dmcp-capabilities-list">
              <li>
                <Badge tone={model.capabilities.resources.available ? 'ok' : 'muted'} label={t('capResources')} />
                {!model.capabilities.resources.available ? <span className="dmcp-tool-description">{t('capPending')}</span> : null}
              </li>
              <li>
                <Badge tone={model.capabilities.prompts.available ? 'ok' : 'muted'} label={t('capPrompts')} />
                {!model.capabilities.prompts.available ? <span className="dmcp-tool-description">{t('capPending')}</span> : null}
              </li>
            </ul>
          </div>

          <h3 className="dmcp-heading">{t('probes')}</h3>
          {model.probes.length === 0 ? <p className="dmcp-status">{t('probeEmpty')}</p> : (
            <ul className="dmcp-probes">
              {model.probes.map((probeRow) => {
                const badge = probeBadge(probeRow.view.status)
                return (
                  <li key={probeRow.view.id} className="dmcp-probe" data-mcp-probe={probeRow.view.id}>
                    <Badge tone={badge.tone} label={probeLabel(badge.badge, t)} />
                    <code>{probeRow.view.serverName}</code>
                    <span className="dmcp-probe-time">{formatProbeTime(probeRow.view)}</span>
                    <span className="dmcp-probe-detail">{probeRow.view.detail ?? t('none')}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  )
}

/** One tone-colored badge chip. The label is visible text, so no `role="img"`
 * or `aria-label`: screen readers announce it exactly once. */
function Badge({ tone, label }: { readonly tone: BadgeTone; readonly label: string }): ReactNode {
  return (
    <span className="dmcp-badge" data-tone={tone} title={label}>
      <span className="dmcp-dot" aria-hidden="true" />
      {label}
    </span>
  )
}
