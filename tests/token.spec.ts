/**
 * Write-token tests: fragment binding, single use, expiry, and audit ids.
 * Pure in-memory logic with a deterministic clock — no file or host access.
 *
 * @module dsh-mcp-panel/test/token.spec
 */

import { describe, expect, it } from 'vitest'
import { WriteTokenStore, WRITE_TOKEN_TTL_MS } from '../src/token.ts'

const FRAGMENT = "- insert:\n    - id: mcp-x\n      name: '@deepseek-ai/dsh-mcp-client'\n"

describe('WriteTokenStore', () => {
  it('issues an opaque token with an audit id and burns it on first use', () => {
    const store = new WriteTokenStore()
    const issued = store.issue(FRAGMENT)
    expect(issued.token).toMatch(/^wpt_/u)
    expect(issued.tokenId).toMatch(/^wti_/u)
    expect(issued.expiresAt).toBeGreaterThan(Date.now())
    const check = store.consume(issued.token, () => FRAGMENT)
    expect(check.ok).toBe(true)
    if (!check.ok) return
    expect(check.tokenId).toBe(issued.tokenId)
    expect(check.fragment).toBe(FRAGMENT)
    expect(store.consume(issued.token, () => FRAGMENT)).toEqual({ ok: false, reason: 'unknown' })
  })

  it('refuses a token whose canonical fragment changed, without burning it', () => {
    const store = new WriteTokenStore()
    const issued = store.issue(FRAGMENT)
    expect(store.consume(issued.token, () => `${FRAGMENT}# changed`)).toEqual({ ok: false, reason: 'mismatch' })
    // A retry with the reviewed operation still succeeds.
    expect(store.consume(issued.token, () => FRAGMENT).ok).toBe(true)
  })

  it('expires tokens after the TTL and refuses empty or unknown values', () => {
    let now = 1_000_000
    const ttl = 1_000
    const store = new WriteTokenStore(ttl, () => now)
    const issued = store.issue(FRAGMENT)
    expect(WRITE_TOKEN_TTL_MS).toBe(5 * 60_000)
    expect(store.consume('', () => FRAGMENT)).toEqual({ ok: false, reason: 'unknown' })
    expect(store.consume('wpt_nope', () => FRAGMENT)).toEqual({ ok: false, reason: 'unknown' })
    now += ttl
    expect(store.consume(issued.token, () => FRAGMENT)).toEqual({ ok: false, reason: 'expired' })
    // An expired token stays dead even after the clock moves backwards.
    now = 1_000_000
    expect(store.consume(issued.token, () => FRAGMENT)).toEqual({ ok: false, reason: 'unknown' })
  })

  it('mints distinct tokens and ids for the same fragment', () => {
    const store = new WriteTokenStore()
    const first = store.issue(FRAGMENT)
    const second = store.issue(FRAGMENT)
    expect(first.token).not.toBe(second.token)
    expect(first.tokenId).not.toBe(second.tokenId)
  })
})
