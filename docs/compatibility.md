# Compatibility

Declared compatibility for this plugin, quoted verbatim from `package.json`.
This file keeps no separate version matrix of its own.

## Host (`@deepseek-ai/dsh`) and Node

- `engines.dsh`: `>=0.2.2-0 <0.4.0-0`
- `engines.node`: `^24.22.3 || >=26.13.1`
- `peerDependencies` for DSH packages (grouped by identical range):
  - `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0 || >=0.1.6-0 <0.2.0 || >=0.1.7-0 <0.2.0 || >=0.2.0-0 <0.4.0-0 || >=0.2.1-0 <0.4.0-0 || >=0.2.2-0 <0.4.0-0 || >=0.2.3-0 <0.4.0-0 || >=0.3.0-0 <0.4.0-0` — `@deepseek-ai/dsh-api-remotes`, `@deepseek-ai/dsh-client-connection`, `@deepseek-ai/dsh-client-locale`, `@deepseek-ai/dsh-client-ui-settings`, `@deepseek-ai/dsh-commands`, `@deepseek-ai/dsh-jobs`, `@deepseek-ai/dsh-tools`, `@deepseek-ai/dsh-typert-protocol`, `@deepseek-ai/dsh-subprocess`
  - `>=0.3.0-0 <0.4.0-0` — optional manager-path peers: `@deepseek-ai/dsh-credentials`, `@deepseek-ai/dsh-mcp-manager`, `@deepseek-ai/dsh-settings`
- Other peers (not DSH releases): `@deepseek-ai/cordis` `^4.0.5-alpha.1 || ^4.2.0-alpha.3`, `@deepseek-ai/cordis-plugin-loader` `^1.0.3 || ~1.2.0-alpha.4`, `@deepseek-ai/schemastery` `^3.18.5-alpha.1 || ^3.20.0-alpha.3`
- Declared tested host releases in the Workshop manifest: 0.2.2-rc.5, 0.2.3-alpha.4, 0.3.0-alpha.1, 0.3.0-rc.1, 0.3.0-rc.2, 0.3.0-rc.3, and 0.3.0-rc.4.

## Client / host shape

- `dsh.client`: present → dual shape: host plugin plus web client (`platform: "web"`; `inject`: 4 package(s)).

## Upgrade policy

- Minor follows the host: this plugin minor tracks the DSH minor line it targets.
- Patch = fixes: patch releases fix bugs/docs and never change the declared host ranges.
- Widening or narrowing a host range ships as a plugin minor.

## Verification

- `pnpm install`
- `pnpm run typecheck` (local checkout type faces) and `pnpm run typecheck:ci` (registry type faces)
- `pnpm test` — vitest, including Host manager/Settings fake-world tests and client render/registration tests
- `pnpm run lint`, `pnpm run build`, `pnpm run verify:self-contained`, `pnpm run verify:artifacts`
- `pnpm run check:readmes`, `pnpm run check:version`
- `.github/workflows/compat.yml` installs the packed tarball into a scratch profile and verifies the row mounts on 0.2.2-rc.5, 0.2.3-alpha.4, 0.3.0-rc.3, and 0.3.0-rc.4.
- A packed 0.7.0 tarball was installed into a fresh 0.3.0-rc.2 web profile and smoke-tested: the plugin row mounted, the `mcpPanel/status` Typert descriptor registered, `/mcp` returned the honest empty state, and the manager Settings preview found namespace `mcp-manager` without leaking env values.
- The unit tests, `typecheck`, `typecheck:ci`, `lint`, `build`, `verify:self-contained`, and `verify:artifacts` were rerun against DSH `0.3.0-rc.4` devDependencies on 2026-12-19; the historical profile-level smoke above was not rerun on rc.4.
- No aggregate `pnpm run check` script is declared.

## Known limitations

- The CI matrix covers those three pinned host releases, not every release admitted by the declared ranges.
- Manager status/config/OAuth paths are covered by unit tests with a fake manager and Settings service; a dedicated end-to-end manager Settings browser test is not part of this repository. The profile compatibility job verifies row mounting on each pinned host.
- MCP prompts, resource subscriptions, exit-code/stderr diagnostics from the manager, and per-server tool allow/deny registration policy remain upstream or out-of-scope.
- `pnpm run check` is absent, so the verification above is a set of explicit gates rather than one aggregate command.
