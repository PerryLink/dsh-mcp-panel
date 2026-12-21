/**
 * Pure manager-configuration operations: parse the console's manager CRUD
 * JSON, validate the official client fields, turn an editor submission into a
 * `config.servers` entry, and redact a review copy of that entry.
 *
 * The manager's `config.servers` is a complete dictionary owned by the
 * manager Loader entry. The Host writes it through Settings path operations;
 * this module never touches a file and never resolves credentials.
 *
 * @module dsh-mcp-panel/manager-config
 */
import { type McpServerConfigInput } from './patch.js';
import type { McpServerConfigView } from './wire.js';
/** One manager `config.servers` operation the console can render or write. */
export type McpManagerOperation = {
    readonly kind: 'add';
    readonly serverName: string;
    readonly config: McpServerConfigInput;
    readonly enabled?: boolean;
} | {
    readonly kind: 'edit';
    readonly serverName: string;
    readonly config: McpServerConfigInput;
    readonly enabled?: boolean;
} | {
    readonly kind: 'remove';
    readonly serverName: string;
} | {
    readonly kind: 'enable';
    readonly serverName: string;
} | {
    readonly kind: 'disable';
    readonly serverName: string;
};
/**
 * Parse and validate one manager CRUD operation JSON. `add` takes the server
 * name from `config.serverName`; `edit` requires the config's server name to
 * match the addressed key (rename through the manager dictionary is refused,
 * because it would silently discard the old OAuth grant identity).
 *
 * @param opJson - untrusted JSON text.
 * @returns the validated operation.
 * @throws with a user-readable message on malformed or invalid input.
 */
export declare function parseManagerOperation(opJson: string): McpManagerOperation;
/**
 * Convert one validated/merged client-shaped config into the flat manager
 * entry (`serverName` is the dictionary key and is deliberately omitted).
 * Loader-only fields (fail-fast, instructions budgets, expressions) never
 * cross into a manager entry.
 *
 * @param config - merged or materialized config.
 * @param enabled - durable enabled intent from the existing entry/add.
 * @returns the manager entry value ready for `servers.<name>`.
 */
export declare function toManagerEntry(config: Record<string, unknown>, enabled: boolean): Record<string, unknown>;
/**
 * Build the entry for a manager add. The manager's flat schema accepts the
 * same client fields as a row, minus loader-only ones.
 *
 * @param config - validated input.
 * @returns the manager entry.
 */
export declare function managerEntryForAdd(config: McpServerConfigInput, enabled?: boolean): Record<string, unknown>;
/**
 * Build the replacement entry for a manager edit, preserving secret env/
 * header values and untouched manager-only fields from the current entry.
 *
 * @param rawEntry - current manager `config.servers[name]` value.
 * @param input - validated editor submission.
 * @param view - sanitized view the editor initialized from.
 * @param enabled - current durable enabled intent.
 * @returns the manager entry to set at `servers.<name>`.
 */
export declare function managerEntryForEdit(rawEntry: unknown, input: McpServerConfigInput, view: McpServerConfigView, enabled: boolean): Record<string, unknown>;
/**
 * Produce a display-safe copy of one manager entry. env/header values and the
 * URL are always masked in previews; the editor already saw only secret keys.
 *
 * @param entry - actual manager entry that would be written.
 * @returns a JSON-safe review copy with no env/header values.
 */
export declare function redactManagerEntry(entry: Record<string, unknown>): Record<string, unknown>;
//# sourceMappingURL=manager-config.d.ts.map