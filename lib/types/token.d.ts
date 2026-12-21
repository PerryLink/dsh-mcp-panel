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
/** Lifetime of one preview-issued write token. */
export declare const WRITE_TOKEN_TTL_MS: number;
/** A freshly issued token plus the audit-safe identifier for its record. */
export interface WriteTokenIssue {
    /** Opaque bearer value; only the preview response carries it. */
    readonly token: string;
    /** Stable short id for audit records (never the bearer value). */
    readonly tokenId: string;
    /** Epoch ms after which the token is refused. */
    readonly expiresAt: number;
}
/** Why a token was refused. */
export type WriteTokenFailureReason = 'unknown' | 'expired' | 'mismatch';
/** Outcome of redeeming a token. */
export type WriteTokenCheck = {
    readonly ok: true;
    /** Stable short id for the consumed record. */
    readonly tokenId: string;
    /** The canonical fragment the token committed to. */
    readonly fragment: string;
    /** Epoch ms when the token was issued. */
    readonly issuedAt: number;
} | {
    readonly ok: false;
    readonly reason: WriteTokenFailureReason;
};
/**
 * In-memory token registry. One store per service instance: tokens never
 * survive a plugin remount, which is the intended fail-closed behavior.
 */
export declare class WriteTokenStore {
    private readonly ttlMs;
    private readonly now;
    private readonly tokens;
    /**
     * @param ttlMs - token lifetime (tests pass a short TTL).
     * @param now - clock seam (tests pass a deterministic clock).
     */
    constructor(ttlMs?: number, now?: () => number);
    /**
     * Mint one token bound to a canonical fragment.
     *
     * @param fragment - exact bytes the host would append.
     * @param at - issue timestamp (tests pass a fixed time).
     * @returns the bearer token, its audit id, and the expiry.
     */
    issue(fragment: string, at?: number): WriteTokenIssue;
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
    consume(token: string, render: (issuedAt: number) => string, at?: number): WriteTokenCheck;
    /** Drop expired records so a long-lived service does not accumulate them. */
    private sweep;
}
//# sourceMappingURL=token.d.ts.map