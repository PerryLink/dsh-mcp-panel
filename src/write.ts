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

import { readdir, copyFile, readFile, rename, writeFile, unlink } from 'node:fs/promises'
import { join, resolve } from 'node:path'
/** Backup filename suffix: `<file>.bak-<epoch-ms>`. */
const BACKUP_SUFFIX = '.bak-'

/** Last backup stamp allocated by this process (no same-millisecond collisions). */
let lastBackupStamp = 0

/** Per-file async serialization queue to prevent concurrent patch writes clobbering each other. */
const fileLocks = new Map<string, Promise<unknown>>()

function withFileLock<T>(filePath: string, task: () => Promise<T>): Promise<T> {
  const key = resolve(filePath)
  const prev = fileLocks.get(key) ?? Promise.resolve()
  const next = prev.catch(() => undefined).then(task)
  fileLocks.set(key, next)
  // Cleanup must not create a second, unobserved rejected promise when the
  // task fails: `.finally()` re-rejects, so the derived promise is caught here.
  void next.finally(() => {
    if (fileLocks.get(key) === next) fileLocks.delete(key)
  }).catch(() => undefined)
  return next
}

/** Fresh-file header when the patch layer does not exist yet. */
const FRESH_FILE_HEADER = `# dsh-mcp-panel managed patch layer (created by the MCP console).
# Operations are APPEND-ONLY: the console never rewrites existing content.
`

/** Outcome of undoing one append after a failed verification. */
export interface PatchRestoreResult {
  /** Whether the pre-write state was restored. */
  readonly restored: boolean
  /** Human-readable description (paths only — never file contents). */
  readonly detail: string
}

/** Hooks around the single append step. */
export interface PatchAppendHooks {
  /**
   * Called after the pre-write backup exists and immediately BEFORE the
   * fragment is appended. A throw here aborts the append, leaving the backup
   * (and a fresh file's header) in place but no generated operation.
   */
  readonly beforeAppend?: (facts: { readonly backupPath: string }) => void | Promise<void>
}

/** Result of one append, including a handle that restores the pre-write state. */
export interface PatchAppendResult {
  /** Absolute timestamped backup of the pre-append file. */
  readonly backupPath: string
  /** Bytes appended. */
  readonly bytes: number
  /** Whether this call created the patch file (its pre-write state was "absent"). */
  readonly createdFile: boolean
  /**
   * Undo this append: copy the backup back over the file, or remove a file
   * this call created. Never throws; the result says whether it worked.
   */
  restore: () => Promise<PatchRestoreResult>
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
export async function appendPatchFragment(
  filePath: string,
  fragment: string,
  backupCount: number,
  hooks?: PatchAppendHooks,
): Promise<PatchAppendResult> {
  return withFileLock(filePath, async () => {
    let existing = true
    try {
      await readFile(filePath, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error
      existing = false
    }

    if (existing) {
      const backupPath = nextBackupPath(filePath)
      await copyFile(filePath, backupPath)
      await hooks?.beforeAppend?.({ backupPath })
      const bytes = await appendFragment(filePath, fragment)
      await pruneBackups(filePath, backupCount)
      return {
        backupPath,
        bytes,
        createdFile: false,
        restore: () => restoreFromBackup(filePath, backupPath),
      }
    }

    await writeFile(filePath, FRESH_FILE_HEADER, { encoding: 'utf8', mode: 0o600 })
    const backupPath = nextBackupPath(filePath)
    // Keep a real backup of the pre-append scaffold: a restore handle must never
    // point at a file that does not exist.
    await copyFile(filePath, backupPath)
    await hooks?.beforeAppend?.({ backupPath })
    const bytes = await appendFragment(filePath, fragment)
    await pruneBackups(filePath, backupCount)
    return {
      backupPath,
      bytes,
      createdFile: true,
      restore: () => removeCreatedFile(filePath, backupPath),
    }
  })
}

/** Allocate a strictly increasing timestamped backup path for one patch layer. */
function nextBackupPath(filePath: string): string {
  lastBackupStamp = Math.max(Date.now(), lastBackupStamp + 1)
  return `${filePath}${BACKUP_SUFFIX}${lastBackupStamp}`
}

/** Restore an existing patch layer from the backup this write created. */
async function restoreFromBackup(filePath: string, backupPath: string): Promise<PatchRestoreResult> {
  try {
    await copyFile(backupPath, filePath)
    return { restored: true, detail: `restored ${filePath} from ${backupPath}` }
  } catch (error) {
    return {
      restored: false,
      detail: `could not restore ${filePath} from ${backupPath}: ${errorText(error)}`,
    }
  }
}

/** Undo a write that created the patch layer: its pre-write state was absent. */
async function removeCreatedFile(filePath: string, backupPath: string): Promise<PatchRestoreResult> {
  try {
    await unlink(filePath)
    return {
      restored: true,
      detail: `removed ${filePath} (created by this write; pre-write state was absent; scaffold backup: ${backupPath})`,
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') {
      return { restored: true, detail: `${filePath} is already absent` }
    }
    return {
      restored: false,
      detail: `could not remove ${filePath}: ${errorText(error)}`,
    }
  }
}

/** One-line message for an unknown thrown value. */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * A patch layer that only contains an empty root list (`[]`) plus comments is
 * not a valid prefix for an appended operation: `[]` ends the YAML document.
 * Removing that one sentinel is the only rewrite this module performs; any
 * real row keeps the append-only guarantee.
 */
function stripEmptyRootList(content: string): string {
  const lines = content.split('\n')
  let emptyRoot = false
  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    if (trimmed === '[]') { emptyRoot = true; continue }
    return content
  }
  if (!emptyRoot) return content
  return lines.filter(line => line.trim() !== '[]').join('\n')
}

/** Append one fragment atomically via temp file + rename, normalizing a trailing newline first. */
async function appendFragment(filePath: string, fragment: string): Promise<number> {
  const content = await readFile(filePath, 'utf8')
  const base = stripEmptyRootList(content)
  const normalized = base.endsWith('\n') ? base : `${base}\n`
  const block = normalized.endsWith('\n\n') || normalized === '' ? `${fragment}\n` : `\n${fragment}\n`
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
  try {
    await writeFile(tmpPath, `${normalized}${block}`, { encoding: 'utf8', mode: 0o600 })
    await rename(tmpPath, filePath)
  } catch (err) {
    await unlink(tmpPath).catch(() => undefined)
    throw err
  }
  // Readback: the appended block must survive exactly as written — a partial
  // write would otherwise surface as a "written" success (issue #27 hardening).
  const after = await readFile(filePath, 'utf8')
  if (!after.includes(fragment)) {
    throw new Error('dsh-mcp-panel: the appended patch fragment could not be read back — the write is suspect; inspect the file before retrying')
  }
  return Buffer.byteLength(block, 'utf8')
}

/** Keep only the newest `keep` `*.bak-*` siblings of `filePath`. */
async function pruneBackups(filePath: string, keep: number): Promise<void> {
  const dir = join(filePath, '..')
  const prefix = filePath.slice(dir.length + 1) + BACKUP_SUFFIX
  let names: string[]
  try {
    names = (await readdir(dir)).filter(name => name.startsWith(prefix))
  } catch {
    return // Directory listing failed — pruning is best-effort, never fatal.
  }
  if (names.length <= keep) return
  const sorted = names
    .map(name => ({ name, stamp: Number(name.slice(prefix.length)) }))
    .filter(entry => Number.isFinite(entry.stamp))
    .sort((left, right) => right.stamp - left.stamp)
  for (const entry of sorted.slice(keep)) {
    try {
      await unlink(join(dir, entry.name))
    } catch {
      // A busy backup file only skips pruning.
    }
  }
}
