<div align="center">

# dsh-mcp-panel

**Console de gerenciamento MCP para DeepSeek Harness: status ao vivo, CRUD via Settings, ações OAuth e console isolado de teste de ferramentas**

Versão atual `v0.8.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · **Português** · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="Captura real de Plugins MCP com status ao vivo e inventário de ferramentas" width="100%">
  <br><sub>Captura real da DSH Web UI: status ao vivo em <strong>Plugins → MCP</strong>, inventário de ferramentas e destino higienizado</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="Bancada isolada de teste de ferramentas MCP" width="100%">
      <br><sub>Bancada isolada: parâmetros JSON e resposta higienizada sem poluir o contexto da conversa</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="Modal de edição de servidor com referência de credencial" width="100%">
      <br><sub>Modal de edição com <code>writeEnabled: true</code> e referência <code>${credential:MCP_TOKEN}</code></sub>
    </td>
  </tr>
</table>

## Problema e posicionamento

Editar `cordis.yml` manualmente para gerenciar vários servidores MCP gera erros de sintaxe e exposição de credenciais, não oferece diagnóstico ao vivo e polui o contexto do modelo ao testar ferramentas. O `dsh-mcp-panel` opera sobre o `@deepseek-ai/dsh-mcp-manager` oficial (com fallback para `@deepseek-ai/dsh-mcp-client`), reunindo diagnóstico, CRUD via Settings, OAuth, visualização somente leitura de Resources e testes isolados na Web UI e no comando `/mcp`, com gravação desativada por padrão.

- **Zero inchaço de contexto e status honesto**: Não registra ferramentas permanentes nem injeta prompts; lê `ctx.mcpManager` e `mcp-manager/status` ao vivo e exibe campos não observados como `unknown` / `—`.
- **Gravação reversível em canal duplo**: Entradas do manager usam Settings oficiais com checagem de conflito por revisão; linhas legadas usam patches anexáveis com `backupCount` backups e rollback automático se a verificação do loader falhar.
- **Teste isolado e detecção de MCP Apps**: Testa ferramentas via pipeline oficial `ctx.tools.execute()` mantendo os resultados apenas no painel; desde `0.8.0` detecta capacidades MCP Apps (`SEP-1865` / `ui://`).

## Arquitetura e fluxo de dados

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="Arquitetura de canal duplo de leitura e gravação do dsh-mcp-panel" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **Canal de leitura e diagnóstico**: Lê primeiro `ctx.mcpManager` (`config.servers`, registros de plugins e stream ao vivo) e recorre a linhas `dsh-mcp-client` apenas na ausência do manager; mascara segredos antes de exibir em **Plugins → MCP** e `/mcp`.
2. **Canal de gravação protegida e OAuth**: Desativado por padrão (`writeEnabled: false`); quando habilitado executa CRUD em Settings, login/logout OAuth com `${credential:REF}` via serviço oficial `credentials` e patches legados com preview token e revalidação do loader.
3. **Teste isolado e recursos**: Executa chamadas de teste via `ctx.tools.execute()` e detecta `@deepseek-ai/dsh-mcp-resources` para navegar recursos somente leitura sem entrar no contexto do modelo.

## Início rápido em 3 minutos

### 1. Instalar o plugin

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. Conferir status e testar comandos

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

Você também pode abrir **Plugins → MCP** na Web GUI do DSH para ver fases de conexão, reconexões, lista de ferramentas e recomendações de recuperação.

## Comandos e capacidades

| Superfície | Tipo | Descrição |
| :--- | :--- | :--- |
| `/mcp` | Comando | Resumo de status ao vivo em uma linha por servidor MCP |
| `/mcp <server> tools` | Comando | Lista nomes e descrições das ferramentas `mcp__*` visíveis ao modelo |
| `/mcp <server> health` | Comando | Sugestões de recuperação a partir de erros mascarados (ENOENT, timeout, 401) |
| `/mcp <server> probe` | Comando | Sonda de conectividade em segundo plano (manager / streamable-http / stdio) |
| `/mcp <server> restart` | Comando | Reinicia um servidor MCP gerenciado pelo manager |
| `/mcp <server> call <tool> [json]` | Comando | Teste isolado de ferramenta via pipeline oficial `ctx.tools.execute()` |
| `mcp_probe` | Ferramenta | Ferramenta opcional de sonda em segundo plano (`probeEnabled`) |
| **Plugins → MCP** / `mcpPanel` | Web UI / Remote | Cartões de status, CRUD via Settings, OAuth, Resources e console de teste |

## Configuração

Estas 7 chaves principais de `Config` podem ser ajustadas em `cordis.patch.yml` (todas as 16 chaves estão em [docs/configuration.md](docs/configuration.md)):

| Chave | Padrão | Descrição |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | Registrar a ferramenta de sonda em segundo plano `mcp_probe` |
| `probeTimeoutMs` | `10000` | Tempo limite por sonda em milissegundos |
| `outputLanguage` | `en` | Idioma de saída do `/mcp` (`en` / `zh` / `es` / `pt` / `hi`) |
| `writeEnabled` | `false` | Chave geral de gravação para Settings, patches legados, OAuth e credenciais |
| `allowUnattendedWrites` | `false` | Permitir gravações na página Settings quando nenhum agente estiver ativo |
| `writeVerifyEnabled` | `true` | Revalidar cada gravação contra o estado reproduzido do loader antes de confirmar |
| `backupCount` | `5` | Quantidade de backups de `cordis.patch.yml` mantidos para patches legados |

## Segurança e validação local

- **Confiança de gravação e mascaramento**: Com agente ativo, toda gravação exige `ctx.approval.request` (`allowed-once`); credenciais em URL, cabeçalhos, segredos em `args`, tokens Bearer e JWTs são mascarados antes da exibição. Consulte [SECURITY.md](SECURITY.md) e [PRIVACY.md](PRIVACY.md).
- **Verificação local e ecossistema**: Execute `pnpm run check` para lint, sincronização de versão, typecheck, testes unitários e validação dos 11 READMEs. Veja [docs/compatibility.md](docs/compatibility.md) e [docs/family.md](docs/family.md). Licenciado sob [Apache-2.0](LICENSE).
