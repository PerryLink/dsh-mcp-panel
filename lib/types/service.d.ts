/**
 * The console's host service: assembles the MCP snapshot and serves it under
 * the `mcpPanel` Typert Remote namespace (`mcpPanel/status`), plus the three
 * console actions — `previewPatch` (render a CRUD operation),
 * `writePatch` (approval-gated append to the profile patch layer, with
 * automatic backup), and `callTool` (a tool trial through the OFFICIAL
 * `ctx.tools.execute` pipeline) — and the panel probe action.
 *
 * Data sources, all read-only:
 * - `ctx.mcpManager` (feature-detected; PRIMARY) — the official manager's
 *   server fleet, including `config.servers` entries and plugin registrations.
 * - `ctx.loader` — standalone mcp-client rows (FALLBACK for profiles without a
 *   manager) and the manager/server declaring rows when the service is absent.
 * - `ctx.tools.getAll()` (or `ctx.tools.schemas()` on the 0.2.2 host line,
 *   see {@link registeredToolSchemas}) / `ctx.tools.execute()` — registered
 *   `mcp__*` tools and the official execution pipeline (permission +
 *   approval + guards).
 * - the shipped upstream `mcp/status` seam — observed via {@link observe}.
 * - `ctx.jobs` — unowned `mcp-probe` background jobs (panel-only results).
 * - `ctx.approval` / `ctx.agents` — feature-detected approval routing.
 *
 * Connection status is reported honestly: without upstream observations the
 * view reads `unknown` with `statusSource: 'derived'`; the panel never infers
 * a connection state from tool-registry presence.
 *
 * Writes are APPEND-ONLY and never touch any file before the approval gate
 * passes; every write first copies the current patch layer to a timestamped
 * backup (see `src/write.ts`).
 *
 * @module dsh-mcp-panel/service
 */
import type { Context } from '@deepseek-ai/cordis';
import type { McpManagedServerStatus } from '@deepseek-ai/dsh-mcp-manager/types';
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import type { JobHooks } from '@deepseek-ai/dsh-jobs';
import { type ToolSchemaFace } from './grouping.js';
import { type ResolvedPatchOp } from './patch.js';
import { type ProbeTarget } from './probe.js';
import type { McpServerStatus } from './upstream.js';
import type { McpCatalogEntryView, McpAuthorizationView, McpPanelSnapshot, McpTrialResultWire, PatchOpenResult, PatchPreview, PatchWriteResult, ProbeStarted, RestartResult, ManagerPreview, ManagerWriteResult, CredentialStoreResult, ServerActionResult } from './wire.js';
declare module '@deepseek-ai/cordis' {
    interface Context {
        /** MCP management console snapshot + actions service (this package). */
        mcpPanel: McpPanelService;
    }
}
/**
 * One candidate MCP config layer for the "open config file" action.
 * `hasMcpRows` is a cheap content sniff (mcp-client or mcp-manager module
 * rows), used to prefer the layer that actually carries this profile's MCP
 * declarations over one that merely exists.
 */
export interface PatchOpenCandidate {
    /** Absolute file path. */
    readonly file: string;
    /** Whether the file exists. */
    readonly exists: boolean;
    /** Whether the content mentions an MCP declaration (client row or manager entry). */
    readonly hasMcpRows: boolean;
}
/**
 * Choose which patch layer the open action targets: layers that carry MCP
 * declarations win (the last such layer — the global layer — wins ties, since
 * it is the profile-independent one users mean by "the MCP config file"); with
 * no MCP rows anywhere, the first existing layer opens. `null` = nothing to
 * open. Pure on purpose: unit-testable without touching the filesystem.
 *
 * @param candidates - profile layer first, global layer second.
 * @returns the file to open, or null when no candidate exists.
 */
export declare function choosePatchFileToOpen(candidates: ReadonlyArray<PatchOpenCandidate>): string | null;
/** The global cordis patch layer (`$DSH_HOME/cordis.patch.yml`, default `~/.dsh`). */
export declare function globalPatchFile(): string;
/** Structured audit record emitted immediately before a profile fragment lands. */
export interface ProfileWriteAudit {
    /** Stable event tag for host log filters. */
    readonly event: 'mcp-panel.profile-write';
    /** ISO timestamp of the append attempt. */
    readonly at: string;
    /** Absolute target patch layer. */
    readonly file: string;
    /** Absolute pre-write backup. */
    readonly backupPath: string;
    /** Operation kind (`add` / `edit` / `disable` / `enable`). */
    readonly op: ResolvedPatchOp['kind'];
    /** Target loader entry id. */
    readonly entryId: string;
    /** Which consent path authorized this write. */
    readonly approvalPath: PatchWriteResult['approvalPath'];
    /** Audit-safe id of the redeemed preview token (never the bearer value). */
    readonly tokenId: string;
    /** Session id supplied by the caller, or null. */
    readonly sessionId: string | null;
}
/** Service-level runtime settings; the plugin passes its resolved config in. */
export interface McpPanelServiceConfig {
    /** Per-probe timeout in milliseconds. */
    probeTimeoutMs: number;
    /** Cap on probe records shown in the panel. */
    maxProbes: number;
    /** Suggested panel refresh interval in ms (0 = on demand). */
    refreshIntervalMs: number;
    /** Whether the passive probe loop runs. */
    passiveProbeEnabled: boolean;
    /** Passive probe interval in milliseconds. */
    passiveProbeIntervalMs: number;
    /** Whether the tool trial console is enabled. */
    trialEnabled: boolean;
    /** Panel-side deadline for one trial tool call. */
    trialTimeoutMs: number;
    /** Cap on the trial result payload in chars. */
    trialMaxResultChars: number;
    /** Whether profile-patch writes are allowed at all. */
    writeEnabled: boolean;
    /** Whether unattended (no running agent) settings-page writes are allowed. */
    allowUnattendedWrites: boolean;
    /** Whether each write is verified against the loader's re-applied state before success. */
    writeVerifyEnabled: boolean;
    /** Polling budget for write verification in ms. */
    writeVerifyTimeoutMs: number;
    /** Number of patch backups retained per write. */
    backupCount: number;
    /** Merged recommended MCP server directory (built-in + user overlay). */
    catalog: readonly McpCatalogEntryView[];
}
/**
 * Read the registered tool list across host lines WITHOUT assuming a single
 * registry API. Current hosts keep their `getAll()` definitions untouched;
 * when `getAll()` is absent — the 0.2.2 host line (`@deepseek-ai/dsh-tools@0.2.2-rc.5`,
 * the current npm stable line, e.g. DSH Desktop 0.14.1) exposes `schemas()`
 * only — the projected schemas are adapted to the same minimal
 * `{ name, description }` face the panel groups, so the snapshot's tool
 * inventory, resource detection, and per-server tool counts keep working.
 * Unknown or partially shaped registry faces read as no tools; `status()`
 * must never throw over a registry shape (issue #68).
 *
 * @param tools - the `ctx.tools` service (unvalidated runtime face).
 * @returns the registered tool schemas, or an empty list when no read is available.
 */
export declare function registeredToolSchemas(tools: unknown): readonly ToolSchemaFace[];
/** MCP management console service, exported over the `mcpPanel` Remote namespace. */
export declare class McpPanelService extends TypertRemoteService {
    private readonly config;
    static inject: string[];
    /** Latest upstream payload per server namespace. */
    private readonly statuses;
    /** Cumulative reconnect attempts observed per server namespace. */
    private readonly reconnects;
    /**
     * Highest `attempt` already counted per server, so re-observing the same
     * payload (HMR remount, event + query seed of one transition) never double
     * counts a reconnect.
     */
    private readonly countedAttempts;
    /** Epoch ms of the latest upstream event receipt per server namespace. */
    private readonly observedAt;
    /** Bounded connection-transition history per server namespace. */
    private readonly statusHistory;
    /** Latest passive-probe reachability per server namespace. */
    private readonly probeStates;
    /** Advertised raw tool names returned by the latest manager probe per server. */
    private readonly probeToolNames;
    /** The trial caller with this instance's own callId sequence. */
    private readonly trialCaller;
    /** Preview tokens minted by this instance (burned once, five-minute TTL). */
    private readonly writeTokens;
    /** Passive-probe loop guard: one sweep at a time. */
    private passiveRunning;
    /**
     * @param ctx - context carrying the loader and tool registry.
     * @param config - resolved runtime settings; defaults apply for direct construction.
     */
    constructor(ctx: Context, config?: McpPanelServiceConfig);
    /**
     * Record one upstream `mcp/status` payload (event or query-seed). Payloads
     * are validated before storage — they are unvalidated runtime data and a
     * malformed one must never poison the strict wire codec downstream. A
     * `connecting` payload with a strictly increasing attempt counts one
     * reconnect; re-observing the same payload never double counts.
     *
     * @param payload - post-transition status facts.
     */
    observe(payload: McpServerStatus): void;
    /**
     * Record one official manager status transition. Reconnect attempts are
     * counted from the manager's attempt counters, and the event itself marks
     * when the panel last observed a transition (the manager list is read live
     * by {@link status}, so only the cumulative counters need their own cache).
     *
     * @param serverName - manager server key.
     * @param payload - the manager status emitted after one transition.
     */
    observeManagerStatus(serverName: string, payload: McpManagedServerStatus): void;
    /** Append one bounded, secret-free transition to a server's in-memory history. */
    private rememberStatus;
    /**
     * Assemble the current snapshot. Read-only: touches no configuration file
     * and mutates no registry. Exported on the wire by the `mcpPanel/status`
     * invocation descriptor in `./wire.ts` (registered through the package's
     * `./typert` manifest) — no method decorator, so the built bundle stays
     * plain ESM.
     *
     * @returns the wire snapshot (validated by the strict Typert codec on both faces).
     */
    status(): McpPanelSnapshot;
    /**
     * Start a one-shot connectivity probe of one configured MCP server
     * (streamable-http or stdio) as an UNOWNED background job — panel-only,
     * like the `mcp_probe` tool, but callable from the settings tab. Exported
     * on the wire by the `mcpPanel/probe` invocation descriptor.
     *
     * @param serverName - configured namespace.
     * @returns the started job id and where the result lands.
     */
    probe(serverName: string): ProbeStarted;
    /**
     * Resolve one server's probe implementation without starting a job. Manager
     * ownership wins over a standalone Loader row of the same name, matching
     * the snapshot's source priority; the manager probe uses the official host
     * validation, template expansion, and OAuth handling.
     *
     * @param serverName - configured namespace.
     * @param timeoutMs - panel-side probe budget.
     * @returns background-job hooks that settle only sanitized display facts.
     */
    probeJobHooks(serverName: string, timeoutMs: number): JobHooks;
    /**
     * Rebuild one manager-owned server through the official manager. This is
     * the recovery operation for a reconnect budget that ran out; it is not a
     * configuration write and therefore does not require `writeEnabled`.
     *
     * @param serverName - manager server key.
     * @returns the rebuilt server key.
     * @throws when the manager or its restart operation is absent, or the name
     *   is not a manager-owned server.
     */
    restart(serverName: string): Promise<RestartResult>;
    /**
     * Review one manager `config.servers` operation without writing. The
     * resulting review is secret-redacted; the token binds the operation, the
     * manager Settings namespace, and the exact Settings revision.
     *
     * @param opJson - manager operation JSON (add/edit/remove/enable/disable).
     * @returns review text, Settings namespace/revision, and a one-time token.
     */
    previewManager(opJson: string): ManagerPreview;
    /**
     * Apply one reviewed manager operation through the official Settings
     * service. The manager adds no write method; Settings path operations
     * preserve other servers, retain inheritance, validate against the official
     * manager schema, and serialize with the profile's other editors.
     *
     * @param opJson - the same operation JSON that was previewed.
     * @param token - preview token bound to the operation and revision.
     * @param revision - Settings revision returned by the preview.
     * @param sessionId - optional current session for approval routing.
     * @returns the mutated namespace, approval path, and post-write note.
     */
    writeManager(opJson: string, token: string, revision: number, sessionId: string | undefined): Promise<ManagerWriteResult>;
    /** Canonical token payload shared by manager preview and write. */
    private managerCanonical;
    /**
     * Read the manager row's Settings descriptor and its current `servers`
     * dictionary. The manager's volatile `servers` path is what Settings
     * exposes; other manager fields are not editable here.
     */
    private managerSettingsState;
    /**
     * Validate one manager operation against the current Settings dictionary and
     * turn it into `SettingsPathOp[]` plus a redacted review. Add refuses names
     * already owned by a manager registration or standalone client row, so the
     * console cannot create a shadowed server.
     */
    private prepareManagerOperation;
    /** The manager's probe operation for one manager-owned server, or undefined. */
    private managerProbeFor;
    /**
     * Start explicit OAuth authorization for one manager-owned entry. This is
     * an owner-only action that writes a credential grant, so the panel's
     * `writeEnabled` kill switch also applies.
     *
     * @param serverName - manager server key.
     * @returns the current authorization attempt (with its browser URL), or null.
     */
    startAuthorization(serverName: string): Promise<McpAuthorizationView | null>;
    /**
     * Cancel one in-flight authorization attempt. Cancellation is allowed even
     * while writes are switched off, because it stops pending work rather than
     * starting it.
     *
     * @param serverName - manager server key.
     * @param attemptId - the attempt id from the current snapshot.
     * @returns the target server.
     */
    cancelAuthorization(serverName: string, attemptId: string): Promise<ServerActionResult>;
    /**
     * Drain authorization and delete the local OAuth grant. The grant can be
     * re-authorized later; client registration is retained by the manager.
     *
     * @param serverName - manager server key.
     * @returns the target server.
     */
    signOut(serverName: string): Promise<ServerActionResult>;
    /**
     * Store one credential value for use in manager env/header templates
     * (`${credential:REF}`). The value crosses the owner-only Remote in this
     * direction and is never returned; the official credentials provider owns
     * durable storage.
     *
     * @param ref - environment-variable-shaped credential reference.
     * @param value - secret value; empty values are refused.
     * @returns the stored reference name.
     */
    storeCredential(ref: string, value: string): Promise<CredentialStoreResult>;
    /**
     * Render one CRUD operation as its append-only patch fragment WITHOUT
     * touching any file. Exported by `mcpPanel/previewPatch`; the editor uses
     * it for the copy-to-clipboard path and the confirm review.
     *
     * The returned fragment is display-safe: values preserved from the existing
     * row (`keepEnv`/`keepHeaders`) render as `***`, while the token commits to
     * the RAW fragment the host would append. The token is a two-step integrity
     * ticket, not human proof — authorization happens in {@link writePatch}.
     *
     * @param opJson - JSON of the operation (add / edit / disable / enable).
     * @returns the redacted fragment, target file, operation count, and token.
     */
    previewPatch(opJson: string): PatchPreview;
    /**
     * Append one CRUD operation to the profile patch layer under an explicit
     * consent gate. Order: kill switch → resolve against loader facts → redeem
     * the preview token → APPROVE → backup → audit → append → verify (rollback
     * on failure).
     *
     * The two-step token is NOT consent: `previewPatch` mints it, so any caller
     * that can preview can also obtain one. It burns on first use, expires after
     * five minutes, and binds the write to the exact RAW fragment resolved from
     * the reviewed operation. Actual authorization:
     *
     * - `writeEnabled: false` rejects every write up front (default).
     * - If a running agent is bound to `sessionId`, the write asks through
     *   `ctx.approval.request` — only `allowed-once` proceeds. The caller's
     *   claims are irrelevant; a missing approval seam fails closed.
     * - With no running agent (settings-page writes happen outside a turn),
     *   `allowUnattendedWrites: true` is required. Enabling it trusts every code
     *   path that can reach the same settings page with write authority.
     * - The token is redeemed before the approval prompt and before any file
     *   mutation, so a refused write cannot replay it.
     *
     * @param opJson - JSON of the operation.
     * @param token - one-time token from `previewPatch` for this exact operation.
     * @param sessionId - optional current session for approval routing.
     * @returns the applied write with audit facts.
     */
    writePatch(opJson: string, token: string, sessionId: string | undefined): Promise<PatchWriteResult>;
    /**
     * Decide whether one write may proceed and which path authorized it.
     *
     * @param kind - operation kind (for the approval reason only).
     * @param sessionId - caller-supplied session id (untrusted routing hint).
     * @returns the authorizing path.
     * @throws when no consent channel allows the write.
     */
    private authorizeWrite;
    /**
     * Refuse a non-owner Remote caller. The settings page runs as the owner;
     * Liveshare viewers receive a distinct owner-only refusal even when the
     * owner grants this plugin's methods. In-process callers (commands, tools)
     * have no invocation and pass through.
     */
    private requireOwner;
    /** Human text for one token refusal (never echoes the token or its hash). */
    private tokenErrorMessage;
    /**
     * Record one structured audit entry immediately before the fragment lands.
     * A logging failure propagates and aborts the append (fail closed).
     *
     * @param input - write facts (paths, kind, consent path, token id, session).
     */
    private auditProfileWrite;
    /**
     * Open the MCP config file in the platform opener. Candidates: the profile
     * patch layer (the layer the console writes) and the global layer
     * (`$DSH_HOME/cordis.patch.yml`). A layer that carries actual MCP
     * declarations wins (see {@link choosePatchFileToOpen}); when neither layer
     * exists the call fails with an actionable error instead of opening nothing.
     * Exported by `mcpPanel/openPatchFile`; the file path is host-computed and
     * never taken from the caller.
     *
     * @returns the file that was opened.
     */
    openPatchFile(): PatchOpenResult;
    /**
     * Run one `mcp__*` tool through the OFFICIAL pipeline
     * (`ctx.tools.execute`): pre-execute permission policy, approval asks,
     * guards, the tool body, and post-execute all apply exactly as for model
     * calls. Exported by `mcpPanel/callTool`; results are panel-only and never
     * enter model context.
     *
     * @param requestJson - JSON of `{ serverName, toolName, argsJson }`.
     * @param sessionId - optional current session for approval routing.
     * @returns the capped trial result.
     */
    callTool(requestJson: string, sessionId: string | undefined): Promise<McpTrialResultWire>;
    /**
     * Export every configured MCP server as a versioned JSON document (backup or
     * share). A row whose config carries a `!!js` expression (not plain JSON)
     * exports as `{ config: null, reason }` — the expression is never evaluated.
     * @returns the pretty-printed JSON export.
     */
    exportConfigs(): string;
    /**
     * Parse an MCP config export into per-server append-only `add` patch
     * fragments WITHOUT touching any file. The client reviews the fragments and
     * confirms a write through the existing `writePatch` gate.
     * @param json - the export JSON text (untrusted).
     * @returns `{ entryId, fragment }` per imported server, in document order.
     */
    importPreview(json: string): Array<{
        entryId: string;
        fragment: string;
    }>;
    /**
     * Parse a configuration document into manager add operations without
     * touching Settings. Each operation is ready for the normal
     * `previewManager`/`writeManager` review flow; a disabled exported entry
     * carries its `enabled: false` intent into the operation.
     *
     * @param json - the export JSON text (untrusted).
     * @returns `{ serverName, opJson }` per manager entry, in document order.
     */
    importManagerPreview(json: string): Array<{
        serverName: string;
        opJson: string;
    }>;
    /** Resolve one wire op against the live loader facts. */
    private resolveOp;
    /** Render validation issues as one actionable error. */
    private issueError;
    /** The loader row for one entry id, or undefined when absent or foreign. */
    private entryOf;
    /**
     * Verify that the loader actually re-applied an appended patch operation.
     * The web profile hot-reloads `cordis.patch.yml` edits, so a valid override
     * becomes observable on the live entry within the budget; anything else
     * (a skipped patch, a row inserted by a later-composed layer such as
     * `$DSH_HOME/cordis.patch.yml`, or a name mismatch) leaves the loader
     * unchanged and must not read as success.
     *
     * @param op - the operation that was appended.
     * @param budgetMs - polling budget; the loop checks every 250 ms.
     */
    private verifyWrite;
    /** Whether the loader currently reflects the intent of one applied op. */
    private writeVerified;
    /** One passive-probe sweep over every configured MCP server (both transports). */
    private runPassiveProbes;
    /**
     * Resolve one configured server's probe spec. Credentials stay inside the
     * returned value and are used for the probe only — they never reach a
     * snapshot, a log, or a display. Streamable-http rows yield their raw
     * endpoint + configured headers; stdio rows yield the launch spec
     * (`command`/`args`, explicit `env` merged after the scrub, optional
     * `cwd`) that the probe spawns.
     *
     * @param serverName - configured namespace.
     * @returns the transport-tagged probe spec, or `undefined` when the server
     *   is not a configured MCP row of either transport.
     */
    probeSpec(serverName: string): ProbeTarget | undefined;
    /**
     * Resolve one server's raw endpoint for the streamable-http probe path.
     * Credentials stay inside this return value and are used for the request
     * only — they never reach a snapshot, a log, or a display.
     *
     * @param serverName - configured namespace.
     * @returns the raw URL + configured headers, or `undefined` when the server
     *   is not a configured streamable-http row.
     */
    rawEndpoint(serverName: string): {
        url: string;
        headers: Record<string, string>;
    } | undefined;
    /** Unowned `mcp-probe` background jobs, newest first, sanitized for display. */
    private probeViews;
    /** Absolute path of the profile patch layer the console writes, or null. */
    private patchFile;
}
export default McpPanelService;
//# sourceMappingURL=service.d.ts.map