/**
 * The console's wire vocabulary: the snapshot types served over the
 * `mcpPanel` Remote namespace, their zod v4 validation schema (the strict
 * codec both Typert faces carry), and the invocation descriptors shared
 * verbatim by the host `./typert` manifest (`src/typert.host.ts`) and the
 * client Remote contribution (`src/client/remote.ts`). One canonical source
 * for both faces keeps the host and client codecs from ever drifting apart.
 *
 * Values that could be large or heterogeneous (trial results) cross the wire
 * as single bounded JSON strings; every scalar here has an explicit shape.
 *
 * @module dsh-mcp-panel/wire
 */
import { z } from 'zod';
declare module '@deepseek-ai/dsh-typert-protocol' {
    interface RemoteErrorDetailsMap {
        /** The panel's host-management surface is owner-only. */
        'mcpPanel/owner-only': {};
    }
}
/** Transport recorded for one configured mcp-client row. */
export type McpTransport = 'stdio' | 'streamable-http' | 'unknown';
/** Cordis Fiber phases projected for display; `null` = no fiber observed. */
export type McpFiberPhase = 'pending' | 'loading' | 'active' | 'failed' | 'unloading' | null;
/** Connection phase from the official manager, the optional legacy `mcp/status` seam, or derived facts. */
export type McpConnectionPhase = 'connecting' | 'connected' | 'waiting' | 'waiting-credentials' | 'waiting-authorization' | 'failed' | 'disabled' | 'exhausted' | 'disposed' | 'unknown';
/** Terminal failure reasons exposed by the official manager/client connection status. */
export type McpConnectionFailure = 'gave-up' | 'reconnect-disabled' | 'unclosed-generation' | 'load' | 'cleanup';
/** Why a configured OAuth server is waiting for explicit authorization. */
export type McpConnectionWaitReason = 'missing' | 'expired' | 'binding' | 'rejected' | 'scope';
/** One live OAuth authorization attempt projected from the manager list. */
export interface McpAuthorizationView {
    /** Attempt identity; cancelling supports only this attempt. */
    readonly id: string;
    /** Current phase of the explicit authorization attempt. */
    readonly phase: 'starting' | 'waiting-browser' | 'exchanging' | 'committing' | 'authorized' | 'cancelled' | 'failed';
    /** Browser page for the Host-side authorization flow, when waiting for a browser. */
    readonly authorizationUrl: string | null;
    /** Sanitized failure description, when failed. */
    readonly lastError: string | null;
}
/** One observed connection transition retained for the per-server history. */
export interface McpStatusHistoryEntry {
    /** Epoch ms of the observation. */
    readonly at: number;
    /** Connection phase reported at that transition. */
    readonly phase: McpConnectionPhase;
    /** Waiting reason or terminal failure code, when one was reported. */
    readonly detail: string | null;
}
/** Provenance of the connection fields: the MCP manager, upstream events, or derived facts. */
export type McpStatusSource = 'manager' | 'upstream-event' | 'derived';
/**
 * Which data source produced one server row: the official MCP manager
 * (`ctx.mcpManager` or its declaring Loader rows), a standalone
 * `@deepseek-ai/dsh-mcp-client` row, or a leftover tool namespace.
 */
export type McpServerSource = 'manager' | 'loader' | 'registry';
/** How a manager-owned row was declared; null outside manager sources. */
export type McpManagerEntrySourceView = 'config' | 'server-row' | 'registered';
/** Data-source facts behind the honest empty state. */
export interface McpPanelSources {
    /** Which channel supplied manager-owned servers (`absent` = no manager composed). */
    manager: 'service' | 'loader' | 'absent';
    /** Whether manager-owned servers could be enumerated at all. */
    managerReadable: boolean;
    /** Manager-owned server rows read from the manager. */
    managerServerCount: number;
    /** Standalone `@deepseek-ai/dsh-mcp-client` rows read from the Loader. */
    loaderServerCount: number;
}
/** The empty-state decision, derived from {@link McpPanelSources}. */
export type McpEmptyState = 'none' | 'empty' | 'manager-unreadable';
/** One MCP tool's model-facing view (public name + one-line description). */
export interface McpToolView {
    /** Public tool name (`mcp__<server>__<raw>` or its deterministic normalized form). */
    name: string;
    /** Server-provided description; empty when absent. */
    description: string;
    /** The tool's input JSON Schema, when the registry exposes it. */
    inputSchema: Record<string, unknown> | null;
    /** The tool's output JSON Schema, when the official definition exposes it. */
    outputSchema?: Record<string, unknown> | null;
    /** Approximate characters this tool definition contributes to a prompt (name + description + schema). */
    schemaChars: number;
}
/**
 * Sanitized editing view of one row's config. Secret VALUES never appear:
 * env/header entries are exposed as KEYS only (the editor's "unchanged"
 * placeholder keeps the raw value host-side). The URL is credential-redacted
 * for display; editing semantics re-merge raw values host-side, so a redacted
 * value never round-trips.
 */
export interface McpServerConfigView {
    /** Effective namespace. */
    serverName: string;
    /** Declared transport; `unknown` when the row is malformed. */
    transport: McpTransport;
    /** stdio: the executable. */
    command: string | null;
    /** stdio: the argument list (display form). */
    args: readonly string[];
    /** stdio: working directory. */
    cwd: string | null;
    /** http: sanitized endpoint URL. */
    url: string | null;
    /** env keys present on the raw row (values never leave the host). */
    envKeys: readonly string[];
    /** header keys present on the raw row (values never leave the host). */
    headerKeys: readonly string[];
    /** Per-tool-call timeout ms, or null when unset. */
    toolCallTimeoutMs: number | null;
    /** failOnStartupError, or null when unset. */
    failOnStartupError: boolean | null;
    /** Per-attempt startup budget in ms, or null when unset. */
    startupTimeoutMs: number | null;
    /** Transport/local-cleanup budget in ms, or null when unset. */
    closeTimeoutMs: number | null;
    /** reconnect.enabled, or null when unset. */
    reconnectEnabled: boolean | null;
    /** reconnect.maxAttempts, or null when unset. */
    reconnectMaxAttempts: number | null;
    /** reconnect.initialDelayMs, or null when unset. */
    reconnectInitialDelayMs: number | null;
    /** reconnect.maxDelayMs, or null when unset. */
    reconnectMaxDelayMs: number | null;
    /** toolLoading policy (`on-demand` keeps tools out of lists until loaded); null when unset. */
    toolLoading: 'eager' | 'on-demand' | null;
    /** OAuth configuration (never contains tokens), or null when not configured. */
    oauth: {
        credentialKey: string;
        clientId: string | null;
        scope: string | null;
        requestTimeoutMs: number | null;
        authorizationTimeoutMs: number | null;
    } | null;
}
/** One derived health suggestion (code = locale key, text = English fallback). */
export interface McpDiagnosticView {
    /** Localization code (`diag_<code>`). */
    code: string;
    /** English fallback text, always renderable. */
    text: string;
}
/** One MCP server's status view. */
export interface McpServerView {
    /** Stable namespace from plugin config. */
    serverName: string;
    /** Which data source produced this row. */
    source: McpServerSource;
    /** Manager declaration source when this row is manager-owned; null otherwise. */
    managerEntrySource: McpManagerEntrySourceView | null;
    /** Loader entry id carrying the mcp-client row (`''` for manager-owned and leftover rows). */
    entryId: string;
    /** Declared transport; `unknown` when the row is not an mcp-client row or is malformed. */
    transport: McpTransport;
    /** Display target: the command line (stdio) or the sanitized URL (streamable-http). */
    target: string;
    /** Effective loader disabled state (includes parent groups and `!!js` evaluation). */
    enabled: boolean;
    /** Whether a configured or registered declaration still exists (false = retained cleanup record). */
    configured: boolean;
    /** Cordis fiber phase of the row; `null` when no fiber exists. */
    fiberPhase: McpFiberPhase;
    /** Config-declared policy facts (reconnect budget, fail-fast, tool timeout); `null` = defaults. */
    configuredNote: string | null;
    /** Registered tools under `mcp__<server>__` (`ctx.tools.getAll()`, or the 0.2.2 `schemas()` fallback). */
    toolCount: number;
    /** The model-visible tools; empty for a server with none registered. */
    tools: readonly McpToolView[];
    /** Connection phase; `unknown` when no upstream status was observed. */
    phase: McpConnectionPhase;
    /** Terminal failure reason exposed by the official manager, or null. */
    failure: McpConnectionFailure | null;
    /** Why an OAuth entry waits for explicit authorization, or null. */
    waitingReason: McpConnectionWaitReason | null;
    /** Current OAuth authorization attempt for a manager-owned entry, or null. */
    authorization: McpAuthorizationView | null;
    /** Most recent observed transitions, oldest first (bounded by the Host). */
    history: readonly McpStatusHistoryEntry[];
    /** Raw tool names advertised by the latest manager probe, when available. */
    advertisedTools?: readonly string[];
    /** Failed attempts in the current outage (upstream); `-1` when unknown. */
    attempt: number;
    /** Resolved reconnect budget (upstream); `-1` when unknown. */
    maxAttempts: number;
    /** Scheduled backoff delay while `waiting`; `null` otherwise or unknown. */
    delayMs: number | null;
    /** Reconnect attempts observed this process; `-1` when unknown. */
    reconnectCount: number;
    /** Most recent error, sanitized for display; `null` when none or unknown. */
    lastError: string | null;
    /** Epoch ms of the last successful connect (upstream); `null` otherwise or unknown. */
    connectedAt: number | null;
    /** Epoch ms when this process last received an upstream status event; `null` without one. */
    observedAt: number | null;
    /** Passive-probe reachability (`null` = probing disabled or never run). */
    probeState: 'reachable' | 'unreachable' | null;
    /** Epoch ms of the latest passive-probe settlement; `null` without one. */
    probeCheckedAt: number | null;
    /** Where the connection fields came from. */
    statusSource: McpStatusSource;
    /** Sanitized editing view of the row's config (`null` for leftover namespaces). */
    config: McpServerConfigView | null;
    /** Derived health suggestions (empty = nothing to suggest). */
    diagnostics: readonly McpDiagnosticView[];
    /** PROPOSED upstream: child exit code at failure; `null` = pending upstream support. */
    exitCode: number | null;
    /** PROPOSED upstream: sanitized stderr tail; `null` = pending upstream support. */
    stderrTail: string | null;
}
/** One background connectivity probe (panel-only; never model context). */
export interface McpProbeView {
    /** Background-job id (`mcp-probe-N`). */
    id: string;
    /** Server the probe targeted. */
    serverName: string;
    /** Job lifecycle state (`unknown` for registry states outside this panel's vocabulary). */
    status: 'running' | 'stopping' | 'completed' | 'killed' | 'failed' | 'unknown';
    /** Epoch ms when the probe started. */
    startedAt: number;
    /** Epoch ms when the probe settled; `null` while running. */
    finishedAt: number | null;
    /** Sanitized one-line detail (HTTP status, latency, server info, or error). */
    detail: string | null;
}
/** One bridged capability's availability (`false` = pending upstream support). */
export interface McpCapabilityView {
    /** Whether the upstream bridge exposes this capability today. */
    available: boolean;
}
/** One recommended MCP server catalog entry (non-secret display view). */
export interface McpCatalogEntryView {
    /** Stable slug, also the `serverName`. */
    id: string;
    /** Display name. */
    name: string;
    /** One-line description. */
    description: string;
    /** Declared transport. */
    transport: 'stdio' | 'streamable-http';
    /** stdio: executable. */
    command?: string;
    /** stdio: argument list. */
    args?: readonly string[];
    /** streamable-http: endpoint URL. */
    url?: string;
    /** Recommended env variable names (values are user-supplied, never shipped). */
    envKeys?: readonly string[];
    /** Recommended header names (values are user-supplied, never shipped). */
    headerKeys?: readonly string[];
    /** Discovery tags. */
    tags?: readonly string[];
}
/** The complete panel snapshot served by `mcpPanel/status`. */
export interface McpPanelSnapshot {
    /** True when the upstream `mcp/status` seam produced data this process. */
    observed: boolean;
    /** Absolute path of the profile patch layer that the CRUD console writes. */
    patchFile: string | null;
    /** Suggested panel refresh interval in ms; `0` = the tab refreshes on demand only. */
    refreshIntervalMs: number;
    /** Data-source facts for the honest empty state. */
    sources: McpPanelSources;
    /** One row per server namespace (configured rows first, leftover namespaces last). */
    servers: readonly McpServerView[];
    /** Connectivity probes this process, newest first. */
    probes: readonly McpProbeView[];
    /** Resources availability (bridged by the shipped `dsh-mcp-resources` service) and Prompts (still deferred upstream). */
    capabilities: {
        resources: McpCapabilityView;
        prompts: McpCapabilityView;
    };
    /** Trial console policy: enabled flag and panel-side limits. */
    trial: {
        enabled: boolean;
        timeoutMs: number;
        maxResultChars: number;
    };
    /** Whether profile-patch writes are allowed at all (kill switch; default false). */
    writeEnabled: boolean;
    /** Recommended MCP server directory (built-in + user overlay). */
    catalog: readonly McpCatalogEntryView[];
}
/** Strict wire schema for one manager OAuth authorization attempt. */
export declare const MCP_AUTHORIZATION_VIEW_SCHEMA: z.ZodObject<{
    id: z.ZodString;
    phase: z.ZodUnion<readonly [z.ZodLiteral<"starting">, z.ZodLiteral<"waiting-browser">, z.ZodLiteral<"exchanging">, z.ZodLiteral<"committing">, z.ZodLiteral<"authorized">, z.ZodLiteral<"cancelled">, z.ZodLiteral<"failed">]>;
    authorizationUrl: z.ZodNullable<z.ZodString>;
    lastError: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
/** Strict wire schema for {@link McpPanelSnapshot} (zod v4, both Typert faces). */
export declare const MCP_PANEL_SNAPSHOT_SCHEMA: z.ZodObject<{
    observed: z.ZodBoolean;
    patchFile: z.ZodNullable<z.ZodString>;
    refreshIntervalMs: z.ZodNumber;
    sources: z.ZodObject<{
        manager: z.ZodUnion<readonly [z.ZodLiteral<"service">, z.ZodLiteral<"loader">, z.ZodLiteral<"absent">]>;
        managerReadable: z.ZodBoolean;
        managerServerCount: z.ZodNumber;
        loaderServerCount: z.ZodNumber;
    }, z.core.$strip>;
    servers: z.ZodArray<z.ZodObject<{
        serverName: z.ZodString;
        source: z.ZodUnion<readonly [z.ZodLiteral<"manager">, z.ZodLiteral<"loader">, z.ZodLiteral<"registry">]>;
        managerEntrySource: z.ZodUnion<readonly [z.ZodLiteral<"config">, z.ZodLiteral<"server-row">, z.ZodLiteral<"registered">, z.ZodNull]>;
        entryId: z.ZodString;
        transport: z.ZodUnion<readonly [z.ZodLiteral<"stdio">, z.ZodLiteral<"streamable-http">, z.ZodLiteral<"unknown">]>;
        target: z.ZodString;
        enabled: z.ZodBoolean;
        configured: z.ZodBoolean;
        fiberPhase: z.ZodUnion<readonly [z.ZodLiteral<"pending">, z.ZodLiteral<"loading">, z.ZodLiteral<"active">, z.ZodLiteral<"failed">, z.ZodLiteral<"unloading">, z.ZodNull]>;
        configuredNote: z.ZodNullable<z.ZodString>;
        toolCount: z.ZodNumber;
        tools: z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            description: z.ZodString;
            inputSchema: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
            outputSchema: z.ZodOptional<z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>>;
            schemaChars: z.ZodNumber;
        }, z.core.$strip>>;
        phase: z.ZodUnion<readonly [z.ZodLiteral<"connecting">, z.ZodLiteral<"connected">, z.ZodLiteral<"waiting">, z.ZodLiteral<"waiting-credentials">, z.ZodLiteral<"waiting-authorization">, z.ZodLiteral<"failed">, z.ZodLiteral<"disabled">, z.ZodLiteral<"exhausted">, z.ZodLiteral<"disposed">, z.ZodLiteral<"unknown">]>;
        failure: z.ZodUnion<readonly [z.ZodLiteral<"gave-up">, z.ZodLiteral<"reconnect-disabled">, z.ZodLiteral<"unclosed-generation">, z.ZodLiteral<"load">, z.ZodLiteral<"cleanup">, z.ZodNull]>;
        waitingReason: z.ZodUnion<readonly [z.ZodLiteral<"missing">, z.ZodLiteral<"expired">, z.ZodLiteral<"binding">, z.ZodLiteral<"rejected">, z.ZodLiteral<"scope">, z.ZodNull]>;
        authorization: z.ZodNullable<z.ZodObject<{
            id: z.ZodString;
            phase: z.ZodUnion<readonly [z.ZodLiteral<"starting">, z.ZodLiteral<"waiting-browser">, z.ZodLiteral<"exchanging">, z.ZodLiteral<"committing">, z.ZodLiteral<"authorized">, z.ZodLiteral<"cancelled">, z.ZodLiteral<"failed">]>;
            authorizationUrl: z.ZodNullable<z.ZodString>;
            lastError: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
        history: z.ZodArray<z.ZodObject<{
            at: z.ZodNumber;
            phase: z.ZodUnion<readonly [z.ZodLiteral<"connecting">, z.ZodLiteral<"connected">, z.ZodLiteral<"waiting">, z.ZodLiteral<"waiting-credentials">, z.ZodLiteral<"waiting-authorization">, z.ZodLiteral<"failed">, z.ZodLiteral<"disabled">, z.ZodLiteral<"exhausted">, z.ZodLiteral<"disposed">, z.ZodLiteral<"unknown">]>;
            detail: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
        advertisedTools: z.ZodOptional<z.ZodArray<z.ZodString>>;
        attempt: z.ZodNumber;
        maxAttempts: z.ZodNumber;
        delayMs: z.ZodNullable<z.ZodNumber>;
        reconnectCount: z.ZodNumber;
        lastError: z.ZodNullable<z.ZodString>;
        connectedAt: z.ZodNullable<z.ZodNumber>;
        observedAt: z.ZodNullable<z.ZodNumber>;
        probeState: z.ZodUnion<readonly [z.ZodLiteral<"reachable">, z.ZodLiteral<"unreachable">, z.ZodNull]>;
        probeCheckedAt: z.ZodNullable<z.ZodNumber>;
        statusSource: z.ZodUnion<readonly [z.ZodLiteral<"manager">, z.ZodLiteral<"upstream-event">, z.ZodLiteral<"derived">]>;
        config: z.ZodNullable<z.ZodObject<{
            serverName: z.ZodString;
            transport: z.ZodUnion<readonly [z.ZodLiteral<"stdio">, z.ZodLiteral<"streamable-http">, z.ZodLiteral<"unknown">]>;
            command: z.ZodNullable<z.ZodString>;
            args: z.ZodArray<z.ZodString>;
            cwd: z.ZodNullable<z.ZodString>;
            url: z.ZodNullable<z.ZodString>;
            envKeys: z.ZodArray<z.ZodString>;
            headerKeys: z.ZodArray<z.ZodString>;
            toolCallTimeoutMs: z.ZodNullable<z.ZodNumber>;
            failOnStartupError: z.ZodNullable<z.ZodBoolean>;
            startupTimeoutMs: z.ZodNullable<z.ZodNumber>;
            closeTimeoutMs: z.ZodNullable<z.ZodNumber>;
            reconnectEnabled: z.ZodNullable<z.ZodBoolean>;
            reconnectMaxAttempts: z.ZodNullable<z.ZodNumber>;
            reconnectInitialDelayMs: z.ZodNullable<z.ZodNumber>;
            reconnectMaxDelayMs: z.ZodNullable<z.ZodNumber>;
            toolLoading: z.ZodUnion<readonly [z.ZodLiteral<"eager">, z.ZodLiteral<"on-demand">, z.ZodNull]>;
            oauth: z.ZodNullable<z.ZodObject<{
                credentialKey: z.ZodString;
                clientId: z.ZodNullable<z.ZodString>;
                scope: z.ZodNullable<z.ZodString>;
                requestTimeoutMs: z.ZodNullable<z.ZodNumber>;
                authorizationTimeoutMs: z.ZodNullable<z.ZodNumber>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
        diagnostics: z.ZodArray<z.ZodObject<{
            code: z.ZodString;
            text: z.ZodString;
        }, z.core.$strip>>;
        exitCode: z.ZodNullable<z.ZodNumber>;
        stderrTail: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    probes: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        serverName: z.ZodString;
        status: z.ZodUnion<readonly [z.ZodLiteral<"running">, z.ZodLiteral<"stopping">, z.ZodLiteral<"completed">, z.ZodLiteral<"killed">, z.ZodLiteral<"failed">, z.ZodLiteral<"unknown">]>;
        startedAt: z.ZodNumber;
        finishedAt: z.ZodNullable<z.ZodNumber>;
        detail: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    capabilities: z.ZodObject<{
        resources: z.ZodObject<{
            available: z.ZodBoolean;
        }, z.core.$strip>;
        prompts: z.ZodObject<{
            available: z.ZodBoolean;
        }, z.core.$strip>;
    }, z.core.$strip>;
    trial: z.ZodObject<{
        enabled: z.ZodBoolean;
        timeoutMs: z.ZodNumber;
        maxResultChars: z.ZodNumber;
    }, z.core.$strip>;
    writeEnabled: z.ZodBoolean;
    catalog: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        description: z.ZodString;
        transport: z.ZodUnion<readonly [z.ZodLiteral<"stdio">, z.ZodLiteral<"streamable-http">]>;
        command: z.ZodOptional<z.ZodString>;
        args: z.ZodOptional<z.ZodArray<z.ZodString>>;
        url: z.ZodOptional<z.ZodString>;
        envKeys: z.ZodOptional<z.ZodArray<z.ZodString>>;
        headerKeys: z.ZodOptional<z.ZodArray<z.ZodString>>;
        tags: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
/**
 * The `mcpPanel/status` invocation descriptor, shared verbatim by the host
 * `TYPERT` manifest (`src/typert.host.ts`) and the client
 * `TypertRemoteContribution` (`src/client/remote.ts`). Hand-written in the
 * exact shape the Typert generator emits; validated by the typert loader and
 * the client registry at mount time.
 */
export declare const MCP_PANEL_STATUS_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/status';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'status';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly never[];
    readonly result: Readonly<{
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    }>;
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** Result of the `mcpPanel/probe` invocation: a started panel-only probe. */
export interface ProbeStarted {
    /** Background-job id (`mcp-probe-N`). */
    jobId: string;
    /** Where the result lands: the settings tab, never model context. */
    note: string;
}
/** Strict wire schema for {@link ProbeStarted}. */
export declare const PROBE_STARTED_SCHEMA: z.ZodObject<{
    jobId: z.ZodString;
    note: z.ZodString;
}, z.core.$strip>;
/**
 * The `mcpPanel/probe` invocation descriptor: start a one-shot probe from the
 * settings panel (same background-job mechanics as the `mcp_probe` tool).
 */
export declare const MCP_PANEL_PROBE_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/probe';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'probe';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** Result of `mcpPanel/restart`: the manager-owned server that was rebuilt. */
export interface RestartResult {
    /** Server key rebuilt with a fresh reconnect budget. */
    serverName: string;
}
/** Strict wire schema for {@link RestartResult}. */
export declare const RESTART_RESULT_SCHEMA: z.ZodObject<{
    serverName: z.ZodString;
}, z.core.$strip>;
/** The `mcpPanel/restart` invocation descriptor: rebuild one manager-owned server. */
export declare const MCP_PANEL_RESTART_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/restart';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'restart';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/**
 * Result of `mcpPanel/previewManager`: a reviewer-facing, secret-redacted
 * projection of one manager `config.servers` operation. The token binds the
 * exact operation and Settings revision; authorization happens on write.
 */
export interface ManagerPreview {
    /** Pretty JSON review of the resulting entry or the row operation. */
    preview: string;
    /** Settings namespace (the manager Loader entry id). */
    namespace: string;
    /** Settings revision the preview was computed from. */
    revision: number;
    /** Single-use write token bound to op + revision + namespace. */
    token: string;
    /** Epoch ms after which the token is refused. */
    tokenExpiresAt: number;
}
/** Strict wire schema for {@link ManagerPreview}. */
export declare const MANAGER_PREVIEW_SCHEMA: z.ZodObject<{
    preview: z.ZodString;
    namespace: z.ZodString;
    revision: z.ZodNumber;
    token: z.ZodString;
    tokenExpiresAt: z.ZodNumber;
}, z.core.$strip>;
/** Result of `mcpPanel/writeManager`: the Settings-backed manager operation. */
export interface ManagerWriteResult {
    /** Settings namespace that was mutated. */
    namespace: string;
    /** Which approval path authorized the write. */
    approvalPath: 'harness-approval' | 'unattended-write';
    /** What the user should know after the atomic Settings write. */
    note: string;
}
/** Strict wire schema for {@link ManagerWriteResult}. */
export declare const MANAGER_WRITE_RESULT_SCHEMA: z.ZodObject<{
    namespace: z.ZodString;
    approvalPath: z.ZodUnion<readonly [z.ZodLiteral<"harness-approval">, z.ZodLiteral<"unattended-write">]>;
    note: z.ZodString;
}, z.core.$strip>;
/** The `mcpPanel/previewManager` invocation descriptor: review one manager config operation. */
export declare const MCP_PANEL_MANAGER_PREVIEW_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/previewManager';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'previewManager';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** The `mcpPanel/writeManager` invocation descriptor: apply one reviewed manager config operation. */
export declare const MCP_PANEL_MANAGER_WRITE_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/writeManager';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'writeManager';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** Result of a manager operation that only confirms its target server. */
export interface ServerActionResult {
    /** Server that the manager acted on. */
    serverName: string;
}
/** Result of storing one credential reference for manager env/header templates. */
export interface CredentialStoreResult {
    /** The reference that now holds a stored value. */
    ref: string;
}
/** Strict wire schema for {@link CredentialStoreResult}. */
export declare const CREDENTIAL_STORE_RESULT_SCHEMA: z.ZodObject<{
    ref: z.ZodString;
}, z.core.$strip>;
/** The `mcpPanel/storeCredential` invocation descriptor. */
export declare const MCP_PANEL_CREDENTIAL_STORE_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/storeCredential';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'storeCredential';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** Strict wire schema for {@link ServerActionResult}. */
export declare const SERVER_ACTION_RESULT_SCHEMA: z.ZodObject<{
    serverName: z.ZodString;
}, z.core.$strip>;
/** The `mcpPanel/startAuthorization` invocation descriptor. */
export declare const MCP_PANEL_AUTH_START_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/startAuthorization';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'startAuthorization';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** The `mcpPanel/cancelAuthorization` invocation descriptor. */
export declare const MCP_PANEL_AUTH_CANCEL_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/cancelAuthorization';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'cancelAuthorization';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** The `mcpPanel/signOut` invocation descriptor. */
export declare const MCP_PANEL_AUTH_SIGNOUT_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/signOut';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'signOut';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/**
 * Result of `mcpPanel/previewPatch`: the generated fragment before any write.
 *
 * The fragment is display-safe (preserved raw secret values render as `***`).
 * `token` is a one-time integrity ticket bound to the canonical RAW fragment,
 * not proof that a human approved the operation: authorization happens in
 * `writePatch` through the host approval seam or the explicit unattended-write
 * opt-in.
 */
export interface PatchPreview {
    /** The generated YAML block (append-only operation). */
    fragment: string;
    /** Absolute target file, or null when the profile patch path is unknown. */
    file: string | null;
    /** Number of operations in the fragment (always 1). */
    ops: number;
    /** Single-use write token for {@link PatchWriteResult}'s invocation. */
    token: string;
    /** Epoch ms after which the token is refused. */
    tokenExpiresAt: number;
}
/** Strict wire schema for {@link PatchPreview}. */
export declare const PATCH_PREVIEW_SCHEMA: z.ZodObject<{
    fragment: z.ZodString;
    file: z.ZodNullable<z.ZodString>;
    ops: z.ZodNumber;
    token: z.ZodString;
    tokenExpiresAt: z.ZodNumber;
}, z.core.$strip>;
/** The `mcpPanel/previewPatch` invocation descriptor: render one CRUD op. */
export declare const MCP_PANEL_PREVIEW_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/previewPatch';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'previewPatch';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** Result of `mcpPanel/writePatch`: the applied append, with audit facts. */
export interface PatchWriteResult {
    /** Absolute file the fragment was appended to. */
    file: string;
    /** Absolute timestamped backup created before the append. */
    backupPath: string;
    /** Which approval path authorized the write. */
    approvalPath: 'harness-approval' | 'unattended-write';
    /** Bytes appended. */
    bytes: number;
    /** Operations applied (always 1). */
    ops: number;
    /** What the user should do next (reload note). */
    note: string;
}
/** Strict wire schema for {@link PatchWriteResult}. */
export declare const PATCH_WRITE_RESULT_SCHEMA: z.ZodObject<{
    file: z.ZodString;
    backupPath: z.ZodString;
    approvalPath: z.ZodUnion<readonly [z.ZodLiteral<"harness-approval">, z.ZodLiteral<"unattended-write">]>;
    bytes: z.ZodNumber;
    ops: z.ZodNumber;
    note: z.ZodString;
}, z.core.$strip>;
/**
 * The `mcpPanel/writePatch` invocation descriptor: token-bound, consent-gated
 * append. The token parameter is required; the server never trusts a
 * caller-declared confirmation flag.
 */
export declare const MCP_PANEL_WRITE_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/writePatch';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'writePatch';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** Result of `mcpPanel/openPatchFile`: the config file the opener launched. */
export interface PatchOpenResult {
    /** Absolute file that was handed to the platform opener. */
    file: string;
}
/** Strict wire schema for {@link PatchOpenResult}. */
export declare const PATCH_OPEN_RESULT_SCHEMA: z.ZodObject<{
    file: z.ZodString;
}, z.core.$strip>;
/** The `mcpPanel/openPatchFile` invocation descriptor: open the MCP config file. */
export declare const MCP_PANEL_OPEN_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/openPatchFile';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'openPatchFile';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly never[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/** Result of `mcpPanel/callTool`: one trial call through the official pipeline. */
export interface McpTrialResultWire {
    /** Panel-assigned correlation id. */
    callId: string;
    /** Whether the pipeline settled the call as an error. */
    isError: boolean;
    /** Whether the JSON projection hit the display cap. */
    truncated: boolean;
    /** Wall-clock duration of the pipeline run in ms. */
    durationMs: number;
    /** Capped JSON of `{ value, content }` or `{ error, content }`. */
    resultJson: string;
}
/** Strict wire schema for {@link McpTrialResultWire}. */
export declare const MCP_TRIAL_RESULT_SCHEMA: z.ZodObject<{
    callId: z.ZodString;
    isError: z.ZodBoolean;
    truncated: z.ZodBoolean;
    durationMs: z.ZodNumber;
    resultJson: z.ZodString;
}, z.core.$strip>;
/** The `mcpPanel/callTool` invocation descriptor: official-pipeline trial call. */
export declare const MCP_PANEL_CALLTOOL_DESCRIPTOR: Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/callTool';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'callTool';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>;
/**
 * The canonical invocation list both Typert faces register — the host
 * manifest and the client contribution share these exact descriptor objects,
 * so the two wire codecs can never drift apart.
 */
export declare const MCP_PANEL_INVOCATIONS: readonly (Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/status';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'status';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly never[];
    readonly result: Readonly<{
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    }>;
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/probe';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'probe';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/restart';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'restart';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/previewManager';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'previewManager';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/writeManager';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'writeManager';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/storeCredential';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'storeCredential';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/startAuthorization';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'startAuthorization';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/cancelAuthorization';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'cancelAuthorization';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/signOut';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'signOut';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/previewPatch';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'previewPatch';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/writePatch';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'writePatch';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/openPatchFile';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'openPatchFile';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly never[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}> | Readonly<{
    readonly id: 'dsh-mcp-panel#mcpPanel/callTool';
    readonly service: 'mcpPanel';
    readonly namespace: 'mcpPanel';
    readonly method: 'callTool';
    readonly invocation: Readonly<{
        kind: "direct";
    }>;
    readonly parameters: readonly Readonly<{
        name: string;
        wire: string;
        source: "json";
        codec: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: z.ZodType;
            readonly create: () => z.ZodType;
        };
    }>[];
    readonly result: {
        readonly mode: 'strict';
        readonly typeSymbol: string;
        readonly schema: z.ZodType;
        readonly create: () => z.ZodType;
    };
    readonly sourceLocation: Readonly<{
        file: "src/wire.ts";
        line: 1;
        column: 1;
    }>;
}>)[];
//# sourceMappingURL=wire.d.ts.map