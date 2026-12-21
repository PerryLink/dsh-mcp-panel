/**
 * MCP server config import/export: a versioned JSON document that round-trips
 * the console's server rows into a shareable/backup file, and parses an import
 * back into validated editor inputs (each ready to render as an append-only
 * `add` patch). Import/export never fabricates a row and never evaluates a
 * `!!js` expression — non-plain-JSON config is exported as `null` with a
 * reason instead of being silently corrupted.
 *
 * @module dsh-mcp-panel/config-io
 */
import { type McpServerConfigInput } from './patch.js';
/** Discriminator of the MCP config export document (version 1). */
export declare const MCP_CONFIG_EXPORT_SCHEMA: 'dsh-mcp-panel/mcp-config@v1';
/** One exported server row. */
export interface McpConfigExportRow {
    /** Loader entry id (the patch row id), absent for manager entries. */
    entryId?: string;
    /** Manager key, present for manager entries. */
    serverName?: string;
    /** Which control plane owns this server. Defaults to `loader` for v1 rows. */
    source?: 'loader' | 'manager';
    /** Raw config, or null when the row was not plain JSON (`!!js` present). */
    config: Record<string, unknown> | null;
    /** Present only when `config` is null. */
    reason?: string;
}
/** One parsed import row: an entry id plus a validated config input. */
export interface McpConfigImportRow {
    /** Which control plane should receive the imported server. */
    source: 'loader' | 'manager';
    /** Loader entry id (imported, or the default from the serverName); empty for manager rows. */
    entryId: string;
    /** Server namespace; for manager rows this is the dictionary key. */
    serverName: string;
    /** Manager entry enabled intent, when exported. */
    enabled?: boolean;
    /** Validated editor config ready for an `add` patch. */
    config: McpServerConfigInput;
}
/**
 * Export the console's MCP server rows as a versioned JSON document. Rows
 * whose config carries a `!!js` expression (not plain JSON) export as
 * `{ config: null, reason }` — the expression is never evaluated or emitted.
 * @param servers - `{ entryId, config }` per mcp-client loader row.
 * @returns the pretty-printed JSON export.
 */
export declare function exportMcpConfigs(servers: ReadonlyArray<{
    entryId: string;
    config: unknown;
    source?: 'loader' | 'manager';
    serverName?: string;
}>): string;
/**
 * Parse an MCP config export back into validated editor inputs. Every server's
 * `config` is validated against the official client face; the first invalid
 * entry fails the whole import with the offending field named (nothing is
 * silently skipped). `entryId` defaults to `mcp-<serverName>` when absent.
 * @param text - the export JSON text (untrusted).
 * @returns the import rows in document order.
 * @throws on malformed JSON, a missing `servers` array, or an invalid entry.
 */
export declare function parseMcpConfigsImport(text: string): McpConfigImportRow[];
/** One stripped secret entry reported by {@link dryRunMcpConfigsImport}. */
export interface StrippedImportSecret {
    readonly serverName: string;
    readonly field: 'env' | 'headers';
    readonly key: string;
}
/** Result of a non-mutating pre-import dry-run with plaintext secrets stripped. */
export interface McpConfigImportDryRun {
    /** Validated rows with plaintext env/header secrets removed (safe for preview or staging). */
    readonly rows: McpConfigImportRow[];
    /** Plaintext secret keys that were stripped so they never enter profile patches verbatim. */
    readonly strippedSecrets: StrippedImportSecret[];
    /** Servers using deprecated HTTP+SSE transports that should migrate to Streamable HTTP. */
    readonly deprecatedTransports: Array<{
        readonly serverName: string;
        readonly transport: string;
    }>;
    /** Reminder that profile writes stay disabled by default (`writeEnabled: false`). */
    readonly writeEnabledByDefault: false;
}
/**
 * Dry-run an MCP config import: validate every row, strip plaintext `env`
 * secrets and `headers` (preserving `${VAR}` placeholders), and flag any
 * deprecated SSE transport without mutating any profile file.
 *
 * @param text - untrusted import JSON text.
 * @returns sanitized rows and audit findings.
 */
export declare function dryRunMcpConfigsImport(text: string): McpConfigImportDryRun;
//# sourceMappingURL=config-io.d.ts.map