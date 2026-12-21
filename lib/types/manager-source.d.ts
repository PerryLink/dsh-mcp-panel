/**
 * Feature-detected read face of the official `@deepseek-ai/dsh-mcp-manager`
 * service (`ctx.mcpManager`) plus its Loader-row fallback.
 *
 * Profiles built from `@deepseek-ai/dsh-web-app` (and the SDK app) mount the
 * manager and declare MCP servers under its `config.servers` dictionary or as
 * `@deepseek-ai/dsh-mcp-manager/server` rows. Those servers are NOT
 * `@deepseek-ai/dsh-mcp-client` Loader rows, so a panel that only scans client
 * rows renders an empty shell on the standard profile. This module is the
 * primary data source: it lists managed servers (name, status, config entry)
 * and the aggregation layer falls back to plain client rows for hosts and
 * profiles that keep the pre-manager composition.
 *
 * Everything here is read defensively and feature-detected: the manager types
 * are not a dependency (older hosts do not ship the package), values are raw
 * runtime data, and one malformed entry must never take the panel down. Raw
 * entries may carry secrets and stay host-side; the aggregation layer
 * sanitizes every field that crosses the wire.
 *
 * @module dsh-mcp-panel/manager-source
 */
import type { Context } from '@deepseek-ai/cordis';
import type { McpAuthorizationView, McpConnectionFailure, McpConnectionPhase, McpConnectionWaitReason } from './wire.js';
/** Exact Loader module name of the official MCP server manager. */
export declare const MCP_MANAGER_MODULE = "@deepseek-ai/dsh-mcp-manager";
/** Exact Loader module name of one manager-declared server row. */
export declare const MCP_MANAGER_SERVER_MODULE = "@deepseek-ai/dsh-mcp-manager/server";
/** Which declaration supplied one manager server's config entry. */
export type McpManagerEntrySource = 'config' | 'server-row' | 'registered';
/** Manager status projected onto the panel's honest status vocabulary. */
export interface McpManagerStatusFacts {
    /** Connection phase in the panel vocabulary. */
    readonly phase: McpConnectionPhase;
    /** Consecutive failed attempts in the current outage (`-1` = unknown). */
    readonly attempt: number;
    /** Attempt budget per outage (`-1` = unknown). */
    readonly maxAttempts: number;
    /** Backoff delay while reconnecting; null otherwise or unknown. */
    readonly delayMs: number | null;
    /** Terminal failure reason, or null when the state is not a terminal failure. */
    readonly failure: McpConnectionFailure | null;
    /** Why an OAuth entry waits for explicit authorization, or null. */
    readonly waitingReason: McpConnectionWaitReason | null;
    /** Manager/client diagnostic text (unsanitized; display layers sanitize). */
    readonly lastError: string | null;
    /** Epoch ms of the last successful connect; null when unknown. */
    readonly connectedAt: number | null;
    /** Tools reported by the manager's connected status; null when unknown. */
    readonly toolCount: number | null;
    /** Manager-owned mount/cleanup failure (rendered as a failed Cordis fiber). */
    readonly mountFailed: boolean;
    /** Durable enabled intent; null when the manager lists a registration only. */
    readonly enabled: boolean | null;
}
/** One manager-owned server read from the manager service or its Loader rows. */
export interface McpManagerServerRow {
    /** Server name (also the tool namespace). */
    readonly name: string;
    /** False for a retained runtime record of a removed entry. */
    readonly configured: boolean;
    /** Which declaration supplied {@link entry}. */
    readonly entrySource: McpManagerEntrySource;
    /** Raw resolved entry (host-side only; never copied to the wire). */
    readonly entry: unknown;
    /** Current manager status facts; null when the manager reports none. */
    readonly status: McpManagerStatusFacts | null;
    /** Current explicit OAuth authorization attempt, when the manager reports one. */
    readonly authorization: McpAuthorizationView | null;
}
/** How this process reached manager-owned servers. */
export type McpManagerMode = 'service' | 'loader' | 'absent';
/** One complete manager read. */
export interface McpManagerRead {
    /** Which channel supplied the rows. */
    readonly mode: McpManagerMode;
    /** Whether at least one channel could enumerate servers. */
    readonly readable: boolean;
    /** Manager-owned server rows, sorted by name. */
    readonly servers: readonly McpManagerServerRow[];
}
/** The read result for a host/profile without any MCP manager. */
export declare const NO_MANAGER: McpManagerRead;
/** One manager-name namespace declaration from the Loader, used for Settings writes. */
export interface McpManagerEntryInfo {
    /** Settings namespace / Loader row id of the manager entry. */
    readonly entryId: string;
    /** Whether the manager row itself is switched off. */
    readonly disabled: boolean;
    /** Raw manager entry config as composed by the Loader. */
    readonly config: unknown;
}
/**
 * Map one raw manager status onto the panel vocabulary. Manager states the
 * panel cannot represent degrade to `unknown` rather than inventing a state;
 * `failed` reasons split into a connection-terminal state (`exhausted`) and
 * manager-owned mount/cleanup failures (rendered as a failed Cordis fiber).
 *
 * @param raw - unvalidated response of `list()`.
 * @param now - epoch ms used to derive the remaining backoff delay.
 * @param entry - the server's raw config entry (enabled intent), or undefined.
 * @returns the projected facts, or null when the payload is not status-shaped.
 */
export declare function mapManagerStatus(raw: unknown, now: number, entry: unknown): McpManagerStatusFacts | null;
/**
 * Project one manager `authorization` value onto the panel vocabulary. A
 * malformed value is omitted rather than allowed to poison the strict wire
 * codec; the authorization attempt is optional and temporary.
 *
 * @param raw - unvalidated `authorization` field from a manager list view.
 * @returns the sanitized-shape attempt, or null.
 */
export declare function mapManagerAuthorization(raw: unknown): McpAuthorizationView | null;
/**
 * Read the MCP manager's server fleet. Prefers the live service; when the
 * service is not composed (older host line, or the manager row failed to
 * mount) the manager and server Loader rows are parsed instead, so a profile
 * that declares servers but cannot mount the service is still reported
 * honestly instead of reading as "nothing configured".
 *
 * @param ctx - host context carrying the optional manager service and loader.
 * @returns mode, readability, and the sorted server rows.
 */
export declare function readMcpManager(ctx: Context): McpManagerRead;
/**
 * Locate the manager row that owns the `config.servers` dictionary.
 * Settings exposes that row under its Loader id, which is also the settings
 * namespace a manager write needs; rows can be disabled and absent from the
 * live service, so the Loader remains the source for the namespace identity.
 *
 * @param ctx - host context carrying the Loader.
 * @returns the manager row info, or undefined when no manager row is composed.
 */
export declare function managerEntryOf(ctx: Context): McpManagerEntryInfo | undefined;
/**
 * The manager's public `probe` action for one server, or undefined when the
 * service is absent or does not expose the operation.
 *
 * @param ctx - host context.
 * @returns a structural probe function, or undefined.
 */
export declare function managerProbeOf(ctx: Context): ((name: string, options: {
    signal?: AbortSignal;
    timeoutMs?: number;
    maxPages?: number;
    maxToolNames?: number;
}) => Promise<unknown>) | undefined;
/**
 * The manager's public `restart` operation for one server, or undefined when
 * the service is absent or does not expose it.
 *
 * @param ctx - host context.
 * @returns the restart function, or undefined.
 */
export declare function managerRestartOf(ctx: Context): ((name: string) => Promise<void>) | undefined;
/** Manager-owned explicit OAuth operations, feature-detected. */
export interface ManagerAuthorizationFace {
    /** Start explicit authorization for one configured/registered OAuth entry. */
    readonly start: (name: string) => Promise<unknown>;
    /** Cancel one selected authorization attempt. */
    readonly cancel: (name: string, attemptId: string) => Promise<void>;
    /** Drain authorization and delete the local grant; client registration remains. */
    readonly signOut: (name: string) => Promise<void>;
}
/**
 * The manager's Host-only OAuth operations. The browser never names an
 * arbitrary server directly to the manager; this panel currently exposes them
 * behind its own owner-only Remote surface.
 *
 * @param ctx - host context.
 * @returns the operations, or undefined when the manager lacks them.
 */
export declare function managerAuthorizationOf(ctx: Context): ManagerAuthorizationFace | undefined;
//# sourceMappingURL=manager-source.d.ts.map