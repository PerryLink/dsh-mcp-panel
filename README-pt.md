# dsh-mcp-panel

[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-mcp-panel?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel?ref=badge)

**Gerencie CRUD de servidores MCP, OAuth, diagnósticos de saúde e testes isolados de ferramentas em uma única página de Plugins — status honesto, gravações reversíveis.**
*把 MCP 服务器的增删改和工具试用收进一个设置页——状态诚实、写入可逆。*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verificado `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Plugin comunitário, sem afiliação com a DeepSeek · [简体中文](README.md) | [English](README-en.md) | [Español](README-es.md) | Português | [हिन्दी](README-hi.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Downloads acumulados no npm: **53,336** (2026-08-14 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-14:2026-12-21/dsh-mcp-panel); contagem bruta do npm incl. CI/espelhos/bots)
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile web add dsh-mcp-panel
```

![Real screenshot of dsh-mcp-panel in DSH Web GUI Plugins -> MCP showing manager-owned c2-demo connected with 2 tools and read-only details](docs/assets/dsh-mcp-panel-hero-real.png)

## Visão geral

Os pacotes oficiais `@deepseek-ai/dsh-mcp-manager` (perfis padrão 0.3) e `@deepseek-ai/dsh-mcp-client` (linhas autônomas) permanecem como a única camada ponte de MCP. O `dsh-mcp-panel` opera de forma limpa por cima como console de operação e superfície de comando `/mcp`: lê estado ao vivo de `ctx.mcpManager` e `mcp-manager/status`, edita `config.servers` via Settings oficial, aciona fluxos OAuth, navega Resources somente leitura e testa ferramentas pelo pipeline oficial `ctx.tools.execute()`; desde `0.8.0`, também detecta capacidades MCP Apps (`SEP-1865` / `ui://`).

![Real UI animation of dsh-mcp-panel in DSH Web GUI expanding the manager-owned server card and displaying its 2 tools](docs/assets/dsh-mcp-panel-demo-real.gif)

> **Nota:** Ambos os caminhos de escrita (Settings do manager e patches legados de linha de cliente) ficam desligados por padrão (`writeEnabled: false`); observabilidade somente leitura, diagnósticos e cópia de snippets legados funcionam imediatamente.

## Início rápido

```sh
# 1. Instalar (escolha uma opção)
dsh plugin --profile web add dsh-mcp-panel
# ou canal git: dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
# ou tarball local: dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz

# 2. Verificar se a linha do perfil está montada
dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
# Windows PowerShell
dsh --profile web --dump-config | Select-String 'id: mcp-panel'
```

Abra **Plugins → MCP** ou execute `/mcp`:

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything restart
/mcp everything call echo '{"message": "hi"}'
```

> **Dica:** Você também pode navegar e instalar pelo DSH Desktop Market adicionando a fonte de catálogo `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json`. Remova com `dsh plugin --profile web remove dsh-mcp-panel`.

### Permissões, rede e custo em resumo

| Item | Detalhes |
|---|---|
| **Permissões locais** | `network:outbound`, `native-code:none`; atua apenas sobre `ctx.mcpManager` / Settings oficiais ou fragmentos de patch legados somente anexação (gravações desligadas por padrão) |
| **Modelo e contexto** | Registra zero ferramentas persistentes de modelo e zero blocos de system prompt; Resources e saídas de teste ficam na UI e nunca entram no contexto do modelo |
| **Chamadas externas e custo** | `Free`; comunica-se apenas com servidores MCP configurados pelo usuário e endpoints oficiais de OAuth/manager, zero telemetria |
| **Desinstalar** | `dsh plugin --profile web remove dsh-mcp-panel` |

## Recursos principais

- **Status ao vivo e diagnósticos de saúde**: Exibe transporte, destino, contagem de ferramentas, fase de conexão, contagem de reconexões e histórico limitado por servidor; `/mcp <server> health` gera dicas práticas para ENOENT, ECONNREFUSED, timeouts, 401/403/404, DNS e limites de taxa.
- **CRUD nativo do Manager e fallback legado**: Edita `config.servers` via Settings oficial com OAuth, ajustes de inicialização/fechamento/reconexão, tokens de pré-visualização e checagens de conflito de revisão; linhas legadas `dsh-mcp-client` oferecem cópia de snippet ou gravações reversíveis somente anexação com backup automático e reverificação do loader.
- **OAuth e referências de credenciais**: Inicia, cancela ou encerra sessões em fluxos OAuth do manager; campos env/header suportam `${credential:REF}` armazenados pelo serviço de credenciais do host com prévias sanitizadas.
- **Console de teste de ferramentas com ciência de esquema**: Invoca ferramentas `mcp__*` via `ctx.tools.execute()` (respeitando permissões e cadeias de aprovação do host) com inspeção de esquema, payloads de exemplo e indicadores de custo de contexto.
- **Catálogo recomendado e importação/exportação**: Traz um catálogo curado de servidores MCP (`catalogEntries` sobrescrevível) mais `exportConfigs()`, `importPreview()` e `importManagerPreview()`.

## Como funciona

![dsh-mcp-panel architecture diagram showing read path from loader, tool registry, and live manager status to /mcp and UI, plus gated Settings and legacy patch write paths with backup and loader verification](docs/assets/dsh-mcp-panel-flow-v5-light.svg)

A precedência de fontes sempre prefere `ctx.mcpManager` (`config.servers`, servidores registrados por plugins e fluxo ao vivo `mcp-manager/status`), recorrendo a linhas autônomas `@deepseek-ai/dsh-mcp-client` somente quando não há manager presente. Estados vazios diferenciam "nenhum servidor configurado" de "manager presente, mas API ilegível".

| Tarefa | `cordis.yml` manual | Console `dsh-mcp-panel` |
|---|---|---|
| Adicionar / editar servidor | Editar indentação YAML manualmente | Formulário respaldado por Settings para linhas do manager (preserva segredos intactos); fragmentos copiáveis ou reversíveis para linhas legadas |
| Diagnosticar falhas | Filtrar logs manualmente | Selos de status ao vivo, motivos de espera/falha, contagens de reconexão e dicas de `/mcp <server> health` |
| Testar uma ferramenta | Gastar contexto do modelo | Console de teste isolado sobre `ctx.tools.execute()` sem poluir o contexto do modelo |
| Recuperar erros | Restaurar arquivo manualmente | Checagens de revisão em Settings para linhas do manager; backups com timestamp `backupCount` e rollback automático para linhas legadas |

## Comandos, ferramentas e interface

### Inventário de superfícies

| Superfície | Tipo | Descrição |
|---|---|---|
| `/mcp` | Comando | Status em uma linha por servidor; legível pelo modelo e reconstruível pelos logs de sessão |
| `/mcp <server> tools` | Comando | Nomes e descrições de ferramentas `mcp__*` visíveis ao modelo |
| `/mcp <server> health` | Comando | Dicas de autocura derivadas do texto de erro sanitizado |
| `/mcp <server> disable` / `enable` | Comando | Desabilita ou reabilita uma linha de servidor |
| `/mcp <server> restart` | Comando | Reinicia um servidor gerenciado pelo manager |
| `/mcp <server> probe` | Comando | Sonda de conectividade em segundo plano (manager / streamable-http / stdio) |
| `/mcp <server> call <tool> [json]` | Comando | Chamada de teste pelo pipeline oficial de ferramentas |
| `mcp_probe` | Ferramenta | Sonda de conectividade em segundo plano opcional (`probeEnabled`) |
| **Plugins → MCP** | Web UI | Cartões de status, CRUD, OAuth, sonda/reinício em lote, navegador Resources e console de teste |
| `mcpPanel` | Typert Remote | Snapshot, prévia e aplicação de manager/patch, OAuth e ações de credenciais |

### Exemplo de saída

Executando `/mcp github tools`:

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

Ramo de erro de servidor desconhecido `/mcp nope tools`:

```text
Unknown MCP server "nope" (configured: github)
```

## Configuração

Todos os parâmetros são campos `Config` do Schemastery configuráveis em `cordis.patch.yml`. As 7 chaves mais comuns estão listadas abaixo; veja [docs/configuration.md](docs/configuration.md) para todas as **16 chaves** e um exemplo completo de patch.

| Chave | Padrão | Significado |
|---|---|---|
| `probeEnabled` | `true` | Registra a ferramenta de sonda em segundo plano `mcp_probe` (resultados apenas no painel) |
| `probeTimeoutMs` | `10000` | Tempo limite por sonda em ms |
| `outputLanguage` | `en` | Idioma de saída do `/mcp`: `en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | Chave geral de escrita necessária para edições em Settings, patches legados, início/saída de OAuth e gravação de credenciais |
| `allowUnattendedWrites` | `false` | Permite gravações na página Settings sem agente ativo (`true` confia no código da mesma página) |
| `writeVerifyEnabled` | `true` | Reverifica cada escrita no estado recarregado do loader antes de reportar sucesso |
| `backupCount` | `5` | Quantidade de backups de `cordis.patch.yml` mantidos por gravação |

## Limites de segurança, permissões e limitações

- **Melhor uso**: Operadores que buscam observabilidade centralizada de saúde MCP, CRUD seguro via Settings, controles OAuth e testes isolados de ferramentas no DSH Web GUI e `/mcp`.
- **Não objetivos**: Não substitui transportes ou protocolos oficiais de MCP client/manager, não envolve o registro de ferramentas nem ignora aprovações do host, e nunca expõe segredos em texto puro.
- **Modelo de confiança de escrita**: `writeEnabled` começa como `false`; com agente ativo, gravações exigem `ctx.approval.request` (apenas `allowed-once`). Tokens de prévia vinculam prévia à aplicação, mas não provam consentimento humano.
- **Redação e privacidade**: Credenciais em query URL, senhas em userinfo, valores de cabeçalhos, tokens Bearer e JWTs são redigidos antes da renderização; snapshots expõem apenas chaves, referências de credencial ou `***`. Veja [PRIVACY.md](PRIVACY.md) e [SECURITY.md](SECURITY.md).
- **Limitações conhecidas**: Templates de prompt MCP e assinaturas de recursos aguardam suporte upstream; códigos de saída e caudas stderr exibem *awaiting upstream* até serem expostos; linhas gerenciadas pelo manager ou registradas por plugins permanecem somente leitura; gravações legadas visando linhas fora do patch de perfil fazem rollback automático e reportam falha.

## Compatibilidade

| Dimensão | Status |
|---|---|
| **Host** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (verificado em `v0.4.0-rc.1`; mantém fallback autônomo 0.2; veja [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `>=24.9.0 <25 || >=26.13.1` (linha de runtime do host `^24.22.3 \|\| >=26.13.1`) |
| **Plataforma** | Web GUI (Host + navegador); UI cobre 8 idiomas de host, `/mcp` suporta 5 idiomas de saída |
| **Modelos** | Qualquer um (visualizações do painel nunca entram no contexto do modelo; apenas a saída de `/mcp` é visível ao modelo) |

## Extensões e recursos avançados

- **Resources e Prompts**: Detecta `@deepseek-ai/dsh-mcp-resources` (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`) para navegação de recursos somente leitura por servidor sem entrar no contexto do modelo. Prompts e assinaturas aguardam suporte upstream.
- **Interoperabilidade com Trust Suite**: Funciona opcionalmente junto com [dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules), [dsh-auto-review](https://github.com/PerryLink/dsh-auto-review), [dsh-audit-log](https://github.com/PerryLink/dsh-audit-log) e [dsh-review-inbox](https://github.com/PerryLink/dsh-review-inbox) sem dependências obrigatórias; todas as chamadas MCP passam pela cadeia de aprovação do host.

## Perguntas frequentes (FAQ)

1. **O status de conexão é ao vivo e o que aparece quando não é observado?**
   Em perfis padrão 0.3, o status transmite ao vivo de `ctx.mcpManager` e `mcp-manager/status`. Campos não observados exibem honestamente `unknown` / `—` (`statusSource: 'derived'`) em vez de adivinhar.
2. **O console pode corromper meu `cordis.patch.yml`?**
   Entradas do manager gravam via Settings oficial `config.servers` com checagens de conflito de revisão; linhas legadas apenas anexam, mantêm `backupCount` backups e fazem rollback automático se a verificação do loader falhar.
3. **Resultados de teste ou segredos vazam para o contexto do modelo?**
   Não. Visualizações do painel, navegação de Resources e saídas de teste nunca entram no contexto do modelo; credenciais vão apenas ao serviço de credenciais do host e são redigidas em todo o resto.
4. **Ele substitui ou interfere no `mcp-client` oficial?**
   Não. Transportes, sincronização de ferramentas e protocolos OAuth permanecem integralmente no manager/client oficial.

## Ecossistema e interoperabilidade

- Distribuição e guias: [Espelho Gitee](https://gitee.com/perrylink/dsh-mcp-panel) · [dshfind](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel) · [DSH Market](https://dsh.market/) · [Guia de plugins](https://perrylink.github.io/dsh-plugin-guide/)
- Catálogo completo de todos os 99 plugins PerryLink: [Família de plugins](docs/family.md).
- Créditos: [@PerryLink](https://github.com/PerryLink) (criador e mantenedor), [@xiaoyuyu6420](https://github.com/xiaoyuyu6420) (PR #5 diagnósticos de build do cliente), [@feiler0](https://github.com/feiler0) (PR #7/#15 sonda MCP stdio).

## Desenvolvimento e licença

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run check:readmes && pnpm pack
```

- Smoke em perfil Web real: `DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs`
- Portão local de release: `node scripts/release.mjs <x.y.z>`

<!-- automd:footer -->
Veja [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md) e [CHANGELOG](CHANGELOG.md). Licenciado sob [Apache-2.0](LICENSE).
<!-- /automd:footer -->
