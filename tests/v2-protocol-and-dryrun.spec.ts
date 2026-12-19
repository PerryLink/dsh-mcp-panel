/**
 * v2.0 P0 tests: MCP 2026-07-28 protocol version header, deprecated transport
 * detection, and pre-import dry-run secret stripping.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MCP_PROTOCOL_VERSION,
  isDeprecatedMcpTransport,
  probeEndpoint,
} from '../src/probe.ts'
import { dryRunMcpConfigsImport, exportMcpConfigs } from '../src/config-io.ts'
import { DEFAULT_WRITE_ENABLED, resolveConfig } from '../src/config.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('MCP 2026-07-28 protocol alignment', () => {
  it('sends MCP-Protocol-Version 2026-07-28 in probeEndpoint headers and payload', async () => {
    const fetchMock = vi.fn(async (_input: unknown, _init?: RequestInit) => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => ({ result: { serverInfo: { name: 'streamable', version: '2.0.0' } } }),
    }) as unknown as Response)
    vi.stubGlobal('fetch', fetchMock)

    const target = ['https', '://', 'mcp.local', '/v2'].join('')
    const outcome = await probeEndpoint(target, {}, 1000, new AbortController().signal)
    expect(outcome.status).toBe('completed')
    const init = (fetchMock.mock.calls[0]?.[1] ?? {}) as RequestInit
    const headers = init.headers as Record<string, string>
    expect(headers['MCP-Protocol-Version']).toBe('2026-07-28')
    expect(MCP_PROTOCOL_VERSION).toBe('2026-07-28')
    const body = JSON.parse(String(init.body)) as { params: { protocolVersion: string } }
    expect(body.params.protocolVersion).toBe('2026-07-28')
  })

  it('flags deprecated HTTP+SSE transports', () => {
    expect(isDeprecatedMcpTransport('sse')).toBe(true)
    expect(isDeprecatedMcpTransport('HTTP+SSE')).toBe(true)
    expect(isDeprecatedMcpTransport('streamable-http')).toBe(false)
    expect(isDeprecatedMcpTransport('stdio')).toBe(false)
  })
})

describe('dryRunMcpConfigsImport & writeEnabled default', () => {
  it('keeps writeEnabled false by default', () => {
    expect(DEFAULT_WRITE_ENABLED).toBe(false)
    expect(resolveConfig(undefined).writeEnabled).toBe(false)
  })

  it('strips plaintext env secrets while preserving ${VAR} placeholders', () => {
    const exported = exportMcpConfigs([
      {
        entryId: 'mcp-github',
        config: {
          serverName: 'github',
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-github'],
          env: {
            GITHUB_TOKEN: 'ghp_plaintext_secret_123',
            API_SECRET: '${MY_API_SECRET}',
            LOG_LEVEL: 'info',
          },
        },
      },
    ])

    const dryRun = dryRunMcpConfigsImport(exported)
    expect(dryRun.writeEnabledByDefault).toBe(false)
    expect(dryRun.strippedSecrets).toEqual([
      { serverName: 'github', field: 'env', key: 'GITHUB_TOKEN' },
    ])
    const env = (dryRun.rows[0]!.config as { env?: Record<string, string> }).env
    expect(env?.['GITHUB_TOKEN']).toBeUndefined()
    expect(env?.['API_SECRET']).toBe('${MY_API_SECRET}')
    expect(env?.['LOG_LEVEL']).toBe('info')
  })
})
