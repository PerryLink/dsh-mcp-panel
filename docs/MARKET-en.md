# MCP Panel (`dsh-mcp-panel`)

Visual MCP management console for DeepSeek Harness: live manager status, Settings-backed server CRUD, OAuth actions, health diagnostics, and an isolated tool trial console.

## Trust & Resource Footprint

| Dimension | Specification |
| :--- | :--- |
| Model tool overhead | Zero system-prompt injection; optionally registers 1 probe tool (`mcp_probe`, disable via `probeEnabled: false`) |
| Write-off by default | `writeEnabled` defaults to `false`; when enabled with an active agent, writes require `ctx.approval.request` |
| Honest status | Reads live `ctx.mcpManager` streams first; unobserved fields show `unknown` / `—` and are never fabricated |
| Isolated trials | Tool trials run through official `ctx.tools.execute()` approval pipeline without entering model context |
| Activation | `hot-reload` ready; Web UI at **Plugins → MCP** + CLI `/mcp` commands |

![dsh-mcp-panel interface preview](docs/assets/dsh-mcp-panel-hero-real.png)

## Why MCP Panel Instead of Hand-Editing `cordis.yml`

- **Live visibility & actionable health**: Inspect connection phase, reconnect counts, authorization status, and model-visible tools in one view, with sanitized diagnostic guidance for `ENOENT`, timeouts, `401`, and rate limits.
- **Safe dual-path writes with rollback**: Standard manager servers edit `config.servers` through official Settings with revision conflict checks and `${credential:REF}` secret storage; legacy standalone client rows use append-only patch fragments with `backupCount` backups and automatic rollback on loader verification failure.
- **Isolated tool trials & MCP Apps probing**: Test MCP tools through the real host permission pipeline without polluting conversation context; browse read-only Resources and probe MCP Apps (`SEP-1865` / `ui://`) capabilities.

![dsh-mcp-panel read and write dual-channel architecture](docs/assets/dsh-mcp-panel-flow-v5-light.svg)

## Quick Install

### Option 1: DSH Official Market (Recommended)

Open **Discover** in DeepSeek Harness, search for `dsh-mcp-panel` or `MCP Panel`, and click **Install**. Activates via hot-reload.

### Option 2: CLI

```bash
dsh plugin --profile web add dsh-mcp-panel
```

Open **Plugins → MCP** in the Web UI or run `/mcp` commands in a session:

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

## Key Slash Commands (`/mcp`)

- `/mcp`: One-line live status summary per server.
- `/mcp <server> tools`: List model-visible `mcp__*` tool names and descriptions.
- `/mcp <server> health`: Derive self-healing guidance from sanitized error text.
- `/mcp <server> probe` / `restart`: Run a background connectivity probe or restart a manager-hosted server.
- `/mcp <server> call <tool> [json]`: Trial a tool call through the official pipeline in isolation.

## Core Configuration

| Key | Default | Description |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | Register the optional `mcp_probe` background connectivity tool |
| `probeTimeoutMs` | `10000` | Timeout per connectivity probe (ms) |
| `outputLanguage` | `en` | `/mcp` output language (`en`, `zh`, `es`, `pt`, `hi`) |
| `writeEnabled` | `false` | Master write switch for Settings CRUD, legacy patches, OAuth, and credentials |
| `allowUnattendedWrites` | `false` | Allow direct Settings writes when no agent is running |
| `writeVerifyEnabled` | `true` | Re-verify every write against loader replay before reporting success |
| `backupCount` | `5` | Number of `cordis.patch.yml` backups retained for legacy row writes |

## Security & Redaction Boundary

- URL credentials, header values, secret `args`, Bearer tokens, and JWTs are redacted before rendering.
- Strictly read-only by default; writes require explicit `writeEnabled: true` and `allowed-once` approval whenever an agent is active.
