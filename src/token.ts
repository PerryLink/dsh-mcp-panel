/**
 * Server-side one-time write tokens for the profile-write handshake.
 *
 * `previewPatch` is the only place a token is minted; it commits to the exact
 * canonical fragment the host would append (the RAW fragment — secret values
 * are never part of any wire payload, only of this in-memory hash). A token
 * expires after {@link WRITE_TOKEN_TTL_MS} and is burned on first use.
 *
 * This is NOT human proof. A caller that can reach `previewPatch` can obtain a
 * token for its own operation; the token only forces a two-step, auditable
 * handshake and binds the write to one reviewed fragment. Authorization is
 * decided separately by the consent gate in `src/service.ts`.
 *
 * @module dsh-mcp-panel/token
 */

import { createHash, randomBytes } from 'node:crypto'

/** Lifetime of one preview-issued write token. */
export const WRITE_TOKEN_TTL_MS = 5 * 60_000

/** A freshly issued token plus the audit-safe identifier for its record. */
export interface WriteTokenIssue {
  /** Opaque bearer value; only the preview response carries it. */
  readonly token: string
  /** Stable short id for audit records (never the bearer value). */
  readonly tokenId: string
  /** Epoch ms after which the token is refused. */
  readonly expiresAt: number
}

/** Why a token was refused. */
export type WriteTokenFailureReason = 'unknown' | 'expired' | 'mismatch'

/** Outcome of redeeming a token. */
export type WriteTokenCheck =
  | {
    readonly ok: true
    /** Stable short id for the consumed record. */
    readonly tokenId: string
    /** The canonical fragment the token committed to. */
    readonly fragment: string
    /** Epoch ms when the token was issued. */
    readonly issuedAt: number
  }
  | { readonly ok: false; readonly reason: WriteTokenFailureReason }

/** One stored token record (the bearer value itself is the map key). */
interface StoredToken {
  readonly tokenId: string
  readonly fragmentHash: string
  readonly issuedAt: number
  readonly expiresAt: number
}

/** SHA-256 hex digest of one string. */
function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

/**
 * In-memory token registry. One store per service instance: tokens never
 * survive a plugin remount, which is the intended fail-closed behavior.
 */
export class WriteTokenStore {
  private readonly tokens = new Map<string, StoredToken>()

  /**
   * @param ttlMs - token lifetime (tests pass a short TTL).
   * @param now - clock seam (tests pass a deterministic clock).
   */
  constructor(
    private readonly ttlMs = WRITE_TOKEN_TTL_MS,
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * Mint one token bound to a canonical fragment.
   *
   * @param fragment - exact bytes the host would append.
   * @param at - issue timestamp (tests pass a fixed time).
   * @returns the bearer token, its audit id, and the expiry.
   */
  issue(fragment: string, at = this.now()): WriteTokenIssue {
    this.sweep(at)
    const token = `wpt_${randomBytes(32).toString('base64url')}`
    const record: StoredToken = {
      tokenId: `wti_${sha256(token).slice(0, 16)}`,
      fragmentHash: sha256(fragment),
      issuedAt: at,
      expiresAt: at + this.ttlMs,
    }
    this.tokens.set(token, record)
    return { token, tokenId: record.tokenId, expiresAt: record.expiresAt }
  }

  /**
   * Redeem a token exactly once. The caller supplies a renderer so the
   * fragment is re-derived from the CURRENT resolved operation at the token's
   * issue time; a changed operation (or changed raw secret values) hashes
   * differently and fails closed.
   *
   * @param token - bearer value from the preview response (untrusted).
   * @param render - re-renders the canonical fragment at the token's issue time.
   * @param at - redemption timestamp.
   * @returns the grant (token consumed) or the refusal reason (token kept
   *   except when expired, because a mismatch may be a caller retry).
   */
  consume(token: string, render: (issuedAt: number) => string, at = this.now()): WriteTokenCheck {
    const record = typeof token === 'string' && token !== '' ? this.tokens.get(token) : undefined
    if (record === undefined) return { ok: false, reason: 'unknown' }
    if (at >= record.expiresAt) {
      this.tokens.delete(token)
      return { ok: false, reason: 'expired' }
    }
    const fragment = render(record.issuedAt)
    if (sha256(fragment) !== record.fragmentHash) return { ok: false, reason: 'mismatch' }
    this.tokens.delete(token)
    return { ok: true, tokenId: record.tokenId, fragment, issuedAt: record.issuedAt }
  }

  /** Drop expired records so a long-lived service does not accumulate them. */
  private sweep(at: number): void {
    for (const [token, record] of this.tokens) {
      if (at >= record.expiresAt) this.tokens.delete(token)
    }
  }
}
