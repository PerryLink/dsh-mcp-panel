/** Manager-native server editor: manager config.servers through official Settings. */

import { useState, type ReactNode } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { MapEditor, nextMapRowId, type MapRow } from './ServerEditor.tsx'
import type { CredentialStoreResult, ManagerPreview, ManagerWriteResult, McpServerConfigView } from '../wire.ts'

/** Manager editor RPCs, supplied by the tab's injected face. */
export interface ManagerServerEditorActions {
  previewManager: (opJson: string) => Promise<ManagerPreview>
  writeManager: (opJson: string, token: string, revision: number) => Promise<ManagerWriteResult>
  storeCredential: (ref: string, value: string) => Promise<CredentialStoreResult>
}

/** Manager editor props. */
export interface ManagerServerEditorProps {
  t: PropsLocale<'settings.mcpPanel'>['t']
  /** Add a new manager entry or edit an existing config.servers entry. */
  mode: 'add' | 'edit'
  /** Sanitized manager entry view; null for add. */
  view: McpServerConfigView | null
  /** Whether Settings-backed manager writes are enabled. */
  writeEnabled: boolean
  actions: ManagerServerEditorActions
  onClose: () => void
  onWritten: () => void
}

/** The previewed operation plus the token-bound review. */
interface ManagerPreviewState {
  readonly result: ManagerPreview
  readonly opJson: string
}

/** Build initial key/value rows; all values start blank so existing secrets are preserved. */
function initialRows(keys: readonly string[]): MapRow[] {
  return keys.map(key => ({ id: nextMapRowId(), key, value: '' }))
}

/** Message text of an arbitrary thrown value. */
function messageOf(value: unknown): string {
  return value instanceof Error ? value.message : String(value)
}

/** Render one manager-native server editor. */
export function ManagerServerEditor({
  t,
  mode,
  view,
  writeEnabled,
  actions,
  onClose,
  onWritten,
}: ManagerServerEditorProps): ReactNode {
  const isEdit = mode === 'edit'
  const [serverName, setServerName] = useState(view?.serverName ?? '')
  const [transport, setTransport] = useState<'stdio' | 'streamable-http'>(view?.transport === 'streamable-http' ? 'streamable-http' : 'stdio')
  const [command, setCommand] = useState(view?.command ?? '')
  const [args, setArgs] = useState((view?.args ?? []).join('\n'))
  const [cwd, setCwd] = useState(view?.cwd ?? '')
  const [url, setUrl] = useState(view?.url ?? '')
  const [timeout, setTimeoutText] = useState(view?.toolCallTimeoutMs == null ? '' : String(view.toolCallTimeoutMs))
  const [startupTimeout, setStartupTimeout] = useState(view?.startupTimeoutMs == null ? '' : String(view.startupTimeoutMs))
  const [closeTimeout, setCloseTimeout] = useState(view?.closeTimeoutMs == null ? '' : String(view.closeTimeoutMs))
  const [reconnectEnabled, setReconnectEnabled] = useState(view === null || view.reconnectEnabled === null ? true : view.reconnectEnabled)
  const [reconnectAttempts, setReconnectAttempts] = useState(view?.reconnectMaxAttempts == null ? '' : String(view.reconnectMaxAttempts))
  const [reconnectInitial, setReconnectInitial] = useState(view?.reconnectInitialDelayMs == null ? '' : String(view.reconnectInitialDelayMs))
  const [reconnectMaxDelay, setReconnectMaxDelay] = useState(view?.reconnectMaxDelayMs == null ? '' : String(view.reconnectMaxDelayMs))
  const [toolLoading, setToolLoading] = useState<'' | 'eager' | 'on-demand'>(view?.toolLoading ?? '')
  const [envRows, setEnvRows] = useState<MapRow[]>(() => initialRows(view?.envKeys ?? []))
  const [headerRows, setHeaderRows] = useState<MapRow[]>(() => initialRows(view?.headerKeys ?? []))
  const [oauthEnabled, setOAuthEnabled] = useState(view?.oauth !== null && view?.oauth !== undefined)
  const [oauthKey, setOAuthKey] = useState(view?.oauth?.credentialKey ?? '')
  const [oauthClientId, setOAuthClientId] = useState(view?.oauth?.clientId ?? '')
  const [oauthScope, setOAuthScope] = useState(view?.oauth?.scope ?? '')
  const [oauthRequestTimeout, setOAuthRequestTimeout] = useState(view?.oauth?.requestTimeoutMs === null ? '' : String(view?.oauth?.requestTimeoutMs ?? ''))
  const [oauthAuthTimeout, setOAuthAuthTimeout] = useState(view?.oauth?.authorizationTimeoutMs === null ? '' : String(view?.oauth?.authorizationTimeoutMs ?? ''))
  const [preview, setPreview] = useState<ManagerPreviewState | null>(null)
  const [busy, setBusy] = useState(false)
  const [armed, setArmed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [written, setWritten] = useState<ManagerWriteResult | null>(null)
  const [credentialRef, setCredentialRef] = useState('')
  const [credentialValue, setCredentialValue] = useState('')
  const [credentialBusy, setCredentialBusy] = useState(false)
  const [credentialNotice, setCredentialNotice] = useState<string | null>(null)
  const [credentialError, setCredentialError] = useState<string | null>(null)

  const rowsToMap = (rows: MapRow[], existingKeys: readonly string[]): { entries: Record<string, string>; keep: string[] } => {
    const entries: Record<string, string> = {}
    const keep: string[] = []
    for (const row of rows) {
      const key = row.key.trim()
      if (key === '') continue
      if (existingKeys.includes(key) && row.value === '') keep.push(key)
      else entries[key] = row.value
    }
    return { entries, keep }
  }

  const optionalNumber = (text: string, label: string, problems: string[]): number | undefined => {
    if (text.trim() === '') return undefined
    const value = Number(text)
    if (!Number.isInteger(value) || value < 1) {
      problems.push(t('positiveInteger').replace('{field}', label))
      return undefined
    }
    return value
  }

  const buildConfig = (problems: string[]): Record<string, unknown> => {
    const existingEnv = view?.envKeys ?? []
    const existingHeaders = view?.headerKeys ?? []
    const env = rowsToMap(envRows, existingEnv)
    const headers = rowsToMap(headerRows, existingHeaders)
    const config: Record<string, unknown> = {
      serverName: serverName.trim(),
      transport,
      ...transport === 'stdio'
        ? {
            command: command.trim(),
            ...args.trim() === '' ? {} : { args: args.split('\n').map(line => line.trim()).filter(line => line !== '') },
            ...cwd.trim() === '' ? {} : { cwd: cwd.trim() },
            env: env.entries,
            ...isEdit ? { keepEnv: env.keep } : {},
          }
        : {
            url: url.trim(),
            headers: headers.entries,
            ...isEdit ? { keepHeaders: headers.keep } : {},
          },
      ...timeout.trim() === '' ? {} : { toolCallTimeoutMs: optionalNumber(timeout, t('fieldTimeout'), problems) },
      ...startupTimeout.trim() === '' ? {} : { startupTimeoutMs: optionalNumber(startupTimeout, t('fieldStartupTimeout'), problems) },
      ...closeTimeout.trim() === '' ? {} : { closeTimeoutMs: optionalNumber(closeTimeout, t('fieldCloseTimeout'), problems) },
      reconnectEnabled,
      ...reconnectAttempts.trim() === '' ? {} : { reconnectMaxAttempts: optionalNumber(reconnectAttempts, t('fieldReconnectMaxAttempts'), problems) },
      ...reconnectInitial.trim() === '' ? {} : { reconnectInitialDelayMs: optionalNumber(reconnectInitial, t('fieldReconnectInitialDelay'), problems) },
      ...reconnectMaxDelay.trim() === '' ? {} : { reconnectMaxDelayMs: optionalNumber(reconnectMaxDelay, t('fieldReconnectMaxDelay'), problems) },
      ...toolLoading === '' ? {} : { toolLoading },
    }
    // Manager entries always get an explicit oauth decision: an object enables
    // it, null clears a previous grant, and stdio has no OAuth capability.
    let oauth: Record<string, unknown> | null = null
    if (transport === 'streamable-http' && oauthEnabled) {
      const key = oauthKey.trim() === '' ? `mcp-client/${serverName.trim()}` : oauthKey.trim()
      if (!key.startsWith('mcp-client/')) problems.push(t('oauthKeyRequired'))
      oauth = {
        credentialKey: key,
        ...oauthClientId.trim() === '' ? {} : { clientId: oauthClientId.trim() },
        ...oauthScope.trim() === '' ? {} : { scope: oauthScope.trim() },
        ...oauthRequestTimeout.trim() === '' ? {} : { requestTimeoutMs: optionalNumber(oauthRequestTimeout, t('fieldOAuthRequestTimeout'), problems) },
        ...oauthAuthTimeout.trim() === '' ? {} : { authorizationTimeoutMs: optionalNumber(oauthAuthTimeout, t('fieldOAuthAuthorizationTimeout'), problems) },
      }
    }
    config['oauth'] = oauth
    return config
  }

  const buildOperation = (): { opJson: string; problems: string[] } => {
    const problems: string[] = []
    if (serverName.trim() === '') problems.push(t('serverNameRequired'))
    const config = buildConfig(problems)
    if (transport === 'streamable-http' && url.trim() === '') problems.push(t('urlRequired'))
    if (transport === 'stdio' && command.trim() === '') problems.push(t('commandRequired'))
    const op = isEdit
      ? { kind: 'edit', serverName: serverName.trim(), config }
      : { kind: 'add', config }
    return { opJson: JSON.stringify(op), problems }
  }

  const doPreview = (): void => {
    setError(null)
    setNotice(null)
    setWritten(null)
    setArmed(false)
    const { opJson, problems } = buildOperation()
    if (problems.length > 0) {
      setError(problems.join(' '))
      return
    }
    setBusy(true)
    void Promise.resolve().then(() => actions.previewManager(opJson)).then(
      (result) => { setPreview({ result, opJson }); setBusy(false) },
      (failure: unknown) => { setError(messageOf(failure)); setBusy(false) },
    )
  }

  const doWrite = (): void => {
    if (preview === null) return
    if (buildOperation().opJson !== preview.opJson) {
      setError(t('previewStale'))
      setArmed(false)
      return
    }
    setError(null)
    setNotice(null)
    setBusy(true)
    void Promise.resolve().then(() => actions.writeManager(preview.opJson, preview.result.token, preview.result.revision)).then(
      (result) => {
        setWritten(result)
        setPreview(null)
        setArmed(false)
        setBusy(false)
        setNotice(t('managerWriteDone').replace('{namespace}', result.namespace))
        onWritten()
      },
      (failure: unknown) => { setError(t('writeFailed').replace('{message}', messageOf(failure))); setBusy(false) },
    )
  }

  /** Store a host-side credential without ever displaying its value again. */
  const doStoreCredential = (): void => {
    setCredentialError(null)
    setCredentialNotice(null)
    setCredentialBusy(true)
    void Promise.resolve().then(() => actions.storeCredential(credentialRef.trim(), credentialValue)).then(
      (result) => {
        setCredentialBusy(false)
        setCredentialValue('')
        setCredentialNotice(t('credentialStored').replaceAll('{ref}', result.ref))
      },
      (failure: unknown) => {
        setCredentialBusy(false)
        setCredentialError(t('writeFailed').replace('{message}', messageOf(failure)))
      },
    )
  }

  return (
    <div className="dmcp-editor" data-mcp-manager-editor={isEdit ? serverName : 'new'}>
      <h4 className="dmcp-heading">{isEdit ? t('managerEditorTitleEdit').replace('{name}', serverName) : t('managerEditorTitleAdd')}</h4>
      <p className="dmcp-patch-hint">{t('managerWriteHint')}</p>
      <div className="dmcp-form">
        <label className="dmcp-field">
          <span>{t('fieldServerName')}</span>
          <input type="text" value={serverName} readOnly={isEdit} onChange={(event) => { setServerName(event.currentTarget.value) }} />
        </label>
        <label className="dmcp-field">
          <span>{t('fieldTransport')}</span>
          <select value={transport} onChange={(event) => { setTransport(event.currentTarget.value === 'streamable-http' ? 'streamable-http' : 'stdio') }}>
            <option value="stdio">stdio</option>
            <option value="streamable-http">streamable-http</option>
          </select>
        </label>
        {transport === 'stdio' ? (
          <>
            <label className="dmcp-field">
              <span>{t('fieldCommand')}</span>
              <input type="text" value={command} onChange={(event) => { setCommand(event.currentTarget.value) }} />
            </label>
            <label className="dmcp-field">
              <span>{t('fieldArgs')}</span>
              <textarea rows={3} value={args} onChange={(event) => { setArgs(event.currentTarget.value) }} />
            </label>
            <label className="dmcp-field">
              <span>{t('fieldCwd')}</span>
              <input type="text" value={cwd} onChange={(event) => { setCwd(event.currentTarget.value) }} />
            </label>
            <MapEditor label={t('fieldEnv')} rows={envRows} setRows={setEnvRows} t={t} />
            <p className="dmcp-patch-hint">{t('credentialTemplateHint')}</p>
          </>
        ) : (
          <>
            <label className="dmcp-field">
              <span>{t('fieldUrl')}</span>
              <input type="text" value={url} onChange={(event) => { setUrl(event.currentTarget.value) }} />
            </label>
            <MapEditor label={t('fieldHeaders')} rows={headerRows} setRows={setHeaderRows} t={t} />
            <p className="dmcp-patch-hint">{t('credentialTemplateHint')}</p>
            <fieldset className="dmcp-map">
              <legend>{t('fieldOAuth')}</legend>
              <label className="dmcp-field">
                <span>{t('fieldOAuthEnable')}</span>
                <input
                  type="checkbox"
                  checked={oauthEnabled}
                  onChange={(event) => {
                    const next = event.currentTarget.checked
                    setOAuthEnabled(next)
                    if (next && oauthKey.trim() === '' && serverName.trim() !== '') setOAuthKey(`mcp-client/${serverName.trim()}`)
                  }}
                />
              </label>
              {oauthEnabled ? (
                <>
                  <label className="dmcp-field">
                    <span>{t('fieldOAuthCredentialKey')}</span>
                    <input type="text" value={oauthKey} onChange={(event) => { setOAuthKey(event.currentTarget.value) }} />
                  </label>
                  <label className="dmcp-field">
                    <span>{t('fieldOAuthClientId')}</span>
                    <input type="text" value={oauthClientId} onChange={(event) => { setOAuthClientId(event.currentTarget.value) }} />
                  </label>
                  <label className="dmcp-field">
                    <span>{t('fieldOAuthScope')}</span>
                    <input type="text" value={oauthScope} onChange={(event) => { setOAuthScope(event.currentTarget.value) }} />
                  </label>
                  <label className="dmcp-field">
                    <span>{t('fieldOAuthRequestTimeout')}</span>
                    <input type="text" value={oauthRequestTimeout} onChange={(event) => { setOAuthRequestTimeout(event.currentTarget.value) }} />
                  </label>
                  <label className="dmcp-field">
                    <span>{t('fieldOAuthAuthorizationTimeout')}</span>
                    <input type="text" value={oauthAuthTimeout} onChange={(event) => { setOAuthAuthTimeout(event.currentTarget.value) }} />
                  </label>
                </>
              ) : null}
            </fieldset>
          </>
        )}
        <label className="dmcp-field">
          <span>{t('fieldTimeout')}</span>
          <input type="text" value={timeout} onChange={(event) => { setTimeoutText(event.currentTarget.value) }} />
        </label>
        <label className="dmcp-field">
          <span>{t('fieldStartupTimeout')}</span>
          <input type="text" value={startupTimeout} onChange={(event) => { setStartupTimeout(event.currentTarget.value) }} />
        </label>
        <label className="dmcp-field">
          <span>{t('fieldCloseTimeout')}</span>
          <input type="text" value={closeTimeout} onChange={(event) => { setCloseTimeout(event.currentTarget.value) }} />
        </label>
        <label className="dmcp-field">
          <span>{t('fieldReconnectEnabled')}</span>
          <input type="checkbox" checked={reconnectEnabled} onChange={(event) => { setReconnectEnabled(event.currentTarget.checked) }} />
        </label>
        <label className="dmcp-field">
          <span>{t('fieldReconnectMaxAttempts')}</span>
          <input type="text" value={reconnectAttempts} onChange={(event) => { setReconnectAttempts(event.currentTarget.value) }} />
        </label>
        <label className="dmcp-field">
          <span>{t('fieldReconnectInitialDelay')}</span>
          <input type="text" value={reconnectInitial} onChange={(event) => { setReconnectInitial(event.currentTarget.value) }} />
        </label>
        <label className="dmcp-field">
          <span>{t('fieldReconnectMaxDelay')}</span>
          <input type="text" value={reconnectMaxDelay} onChange={(event) => { setReconnectMaxDelay(event.currentTarget.value) }} />
        </label>
        <label className="dmcp-field">
          <span>{t('fieldToolLoading')}</span>
          <select
            data-mcp-field="toolLoading"
            value={toolLoading}
            onChange={(event) => {
              const value = event.currentTarget.value
              setToolLoading(value === 'eager' || value === 'on-demand' ? value : '')
            }}
          >
            <option value="">{t('toolLoadingDefault')}</option>
            <option value="eager">{t('toolLoadingEager')}</option>
            <option value="on-demand">{t('toolLoadingOnDemand')}</option>
          </select>
        </label>
      </div>
      <details className="dmcp-map dmcp-credential-helper">
        <summary>{t('credentialHelper')}</summary>
        <p className="dmcp-patch-hint">{t('credentialHelperHint')}</p>
        <div className="dmcp-form">
          <label className="dmcp-field">
            <span>{t('credentialRef')}</span>
            <input type="text" value={credentialRef} onChange={(event) => { setCredentialRef(event.currentTarget.value) }} />
          </label>
          <label className="dmcp-field">
            <span>{t('credentialValue')}</span>
            <input type="password" autoComplete="off" value={credentialValue} onChange={(event) => { setCredentialValue(event.currentTarget.value) }} />
          </label>
        </div>
        <div className="dmcp-editor-actions">
          <button
            type="button"
            className="dmcp-action"
            disabled={!writeEnabled || credentialBusy}
            onClick={doStoreCredential}
          >
            {t('storeCredential')}
          </button>
        </div>
        {!writeEnabled ? <p className="dmcp-error-text">{t('writeDisabled')}</p> : null}
        {credentialNotice !== null ? <p className="dmcp-notice">{credentialNotice}</p> : null}
        {credentialError !== null ? <p className="dmcp-error-text" role="alert">{credentialError}</p> : null}
      </details>
      <div className="dmcp-editor-actions">
        <button type="button" className="dmcp-action" onClick={doPreview} disabled={busy}>{t('previewManagerChange')}</button>
        <button type="button" className="dmcp-action" onClick={onClose} disabled={busy}>{t('cancel')}</button>
      </div>
      {error !== null ? <p className="dmcp-error-text" role="alert">{error}</p> : null}
      {notice !== null ? <p className="dmcp-notice">{notice}</p> : null}
      {written !== null ? <p className="dmcp-notice">{t(prevWrittenLabel(written.approvalPath))}</p> : null}
      {preview !== null ? (
        <div className="dmcp-patch">
          <p className="dmcp-patch-hint">
            {t('managerPreviewTarget').replace('{namespace}', preview.result.namespace).replace('{revision}', String(preview.result.revision))}
          </p>
          <pre className="dmcp-fragment">{preview.result.preview}</pre>
          <div className="dmcp-editor-actions">
            {writeEnabled ? (
              armed ? (
                <button type="button" className="dmcp-action dmcp-confirm" onClick={doWrite} disabled={busy}>{t('confirmWrite')}</button>
              ) : (
                <button type="button" className="dmcp-action" onClick={() => { setArmed(true) }} disabled={busy}>{t('writeManager')}</button>
              )
            ) : null}
          </div>
          {!writeEnabled ? <p className="dmcp-error-text">{t('writeDisabled')}</p> : null}
          {armed ? <p className="dmcp-notice">{t('writeRequiresConfirm')}</p> : null}
        </div>
      ) : null}
    </div>
  )
}

/** Localized approval-channel label for one manager write result. */
function prevWrittenLabel(path: ManagerWriteResult['approvalPath']): 'approvalHarness' | 'approvalUnattended' {
  return path === 'harness-approval' ? 'approvalHarness' : 'approvalUnattended'
}
