/**
 * Profile patch-layer writes for the console. APPEND-ONLY by design: the
 * console never rewrites `cordis.patch.yml` — it appends one generated
 * operation block at a time, after copying the current file to a timestamped
 * backup. The Loader applies patch lists in order, so an appended operation
 * is the effective configuration; user comments and unrelated rows stay
 * byte-for-byte untouched. Backups are pruned to the newest `backupCount`.
 *
 * Every write is reversible: the backup restores the previous state, and an
 * appended block can be hand-removed to undo.
 *
 * @module dsh-mcp-panel/write
 */
/** Outcome of undoing one append after a failed verification. */
export interface PatchRestoreResult {
    /** Whether the pre-write state was restored. */
    readonly restored: boolean;
    /** Human-readable description (paths only — never file contents). */
    readonly detail: string;
}
/** Hooks around the single append step. */
export interface PatchAppendHooks {
    /**
     * Called after the pre-write backup exists and immediately BEFORE the
     * fragment is appended. A throw here aborts the append, leaving the backup
     * (and a fresh file's header) in place but no generated operation.
     */
    readonly beforeAppend?: (facts: {
        readonly backupPath: string;
    }) => void | Promise<void>;
}
/** Result of one append, including a handle that restores the pre-write state. */
export interface PatchAppendResult {
    /** Absolute timestamped backup of the pre-append file. */
    readonly backupPath: string;
    /** Bytes appended. */
    readonly bytes: number;
    /** Whether this call created the patch file (its pre-write state was "absent"). */
    readonly createdFile: boolean;
    /**
     * Undo this append: copy the backup back over the file, or remove a file
     * this call created. Never throws; the result says whether it worked.
     */
    restore: () => Promise<PatchRestoreResult>;
}
/**
 * Copy the current patch file to a timestamped backup, append one fragment,
 * and prune backups beyond `backupCount` (newest kept). Creates the file with
 * an empty list header when it does not exist.
 *
 * @param filePath - absolute path of the profile patch layer.
 * @param fragment - the generated YAML block (no trailing newline needed).
 * @param backupCount - backups retained (>= 1).
 * @param hooks - pre-append audit hook (runs after the backup exists).
 * @returns the backup path, bytes appended, and the rollback handle.
 * @throws when any file operation fails; nothing is partially applied after
 *   the backup step (backup → append, in that order).
 */
export declare function appendPatchFragment(filePath: string, fragment: string, backupCount: number, hooks?: PatchAppendHooks): Promise<PatchAppendResult>;
//# sourceMappingURL=write.d.ts.map