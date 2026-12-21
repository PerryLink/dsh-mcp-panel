/** The MCP management console tab: server cards, CRUD editor, trial console, capabilities, probes. */
import { type ReactNode } from 'react';
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import type { McpPanelSnapshot, ManagerPreview, ManagerWriteResult, CredentialStoreResult, McpAuthorizationView, McpTrialResultWire, PatchOpenResult, PatchPreview, PatchWriteResult, ProbeStarted, RestartResult, ServerActionResult } from '../wire.js';
/** Registration-side injected face: the console RPCs (RemoteResult already unwrapped). */
export interface McpPanelTabInjected {
    /** Read the current Host snapshot. */
    status: () => Promise<McpPanelSnapshot>;
    /** Start a one-shot probe of one streamable-http server (panel-only result). */
    probe: (serverName: string) => Promise<ProbeStarted>;
    /** Rebuild one manager-owned server. */
    restart: (serverName: string) => Promise<RestartResult>;
    /** Follow the manager's change stream; returns a disposer. */
    watchManager?: (onChange: () => void) => () => void;
    /** Render one CRUD operation as its patch fragment (no write). */
    previewPatch: (opJson: string) => Promise<PatchPreview>;
    /** Token-bound, consent-gated append of one CRUD operation to the profile patch layer. */
    writePatch: (opJson: string, token: string) => Promise<PatchWriteResult>;
    /** Review one manager `config.servers` operation without writing. */
    previewManager: (opJson: string) => Promise<ManagerPreview>;
    /** Apply one reviewed manager operation through official Settings. */
    writeManager: (opJson: string, token: string, revision: number) => Promise<ManagerWriteResult>;
    /** Start explicit manager OAuth authorization. */
    startAuthorization: (serverName: string) => Promise<McpAuthorizationView | null>;
    /** Cancel one in-flight manager authorization attempt. */
    cancelAuthorization: (serverName: string, attemptId: string) => Promise<ServerActionResult>;
    /** Sign out of a manager OAuth server. */
    signOut: (serverName: string) => Promise<ServerActionResult>;
    /** Store one credential for manager env/header templates. */
    storeCredential: (ref: string, value: string) => Promise<CredentialStoreResult>;
    /** Open the MCP config file (profile layer, else the global layer) in the platform opener. */
    openPatchFile: () => Promise<PatchOpenResult>;
    /** Trial-call one tool through the official pipeline. */
    callTool: (requestJson: string) => Promise<McpTrialResultWire>;
}
/** Full component props assembled by the Settings slot renderer. */
export type McpPanelTabProps = PropsRuntime<'plugins.tab'> & PropsLocale<'settings.mcpPanel'> & InjectFace<McpPanelTabInjected>;
/** Render the MCP management console tab. */
export declare function McpPanelTab({ status, probe, restart, watchManager, previewPatch, writePatch, previewManager, writeManager, startAuthorization, cancelAuthorization, signOut, storeCredential, openPatchFile, callTool, t, }: McpPanelTabProps): ReactNode;
//# sourceMappingURL=McpPanelTab.d.ts.map