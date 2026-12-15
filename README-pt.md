<div align="center">

<a href="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png"><img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png" width="100%" alt="Captura real do dsh-mcp-panel: Plugins -> MCP no DSH Web GUI — o servidor c2-demo Connected com 2 Tools; expandido mostra Source: MCP manager, os campos de status, o alvo stdio, e o inventário de ferramentas"></a>

*Captura real (2026-12-13, DSH Web GUI 1440×900): renderizada pelo dsh-mcp-panel real, com o servidor fornecido pelo MCP manager oficial. O hero ilustrativo de tema duplo anterior é mantido em `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp`.*

# dsh-mcp-panel

Versão atual `0.7.0`.

**Inspecione, gerencie e teste servidores MCP em uma única página de Plugins — status ao vivo, gravações via Configurações oficiais, OAuth e diagnósticos honestos.**

O console de gestão do cliente MCP oficial do DeepSeek Harness: inspecione o status ao vivo, gerencie servidores em **Plugins → MCP**, cuide do OAuth e teste ferramentas em vez de escrever YAML à mão.

Última verificação: DeepSeek Harness `dsh-v0.3.0-rc.2` (2026-12-15).

[Instalar](#instalação-em-três-passos) · [Configuração](#configuração) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.2%20%3C0.4.0-4B67B4?style=flat-square&labelColor=2B3245)](#compatibilidade)
[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%5E24.22%20%7C%7C%20%3E%3D26.13-339933?style=flat-square&labelColor=2B3245)](#compatibilidade)

[![Stars](https://img.shields.io/github/stars/PerryLink/dsh-mcp-panel?style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/stargazers)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-mcp-panel?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel?ref=badge)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/PerryLink/dsh-mcp-panel/badge)](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel)
[![DSH Market](https://img.shields.io/badge/DSH_Market-listed-4B67B4?style=flat-square&labelColor=2B3245)](https://dsh.market/)
[![Gitee](https://img.shields.io/badge/Gitee-mirror-C71D23?style=flat-square&labelColor=2B3245&logo=gitee)](https://gitee.com/perrylink/dsh-mcp-panel)

```sh
dsh plugin --profile <name> add dsh-mcp-panel
```

</div>

<sub>Repositório oficial mantido pela PerryLink: <https://github.com/PerryLink/dsh-mcp-panel> (o Gitee é um espelho). Plugin da comunidade, sem afiliação com a DeepSeek.</sub>

## O que é

O manager e o cliente MCP oficiais são a ponte: o manager da 0.3 mantém um conjunto `config.servers`, e cada entrada do manager ou linha independente de `@deepseek-ai/dsh-mcp-client` conecta o transporte, sincroniza ferramentas e registra os nomes `mcp__<server>__<tool>`. O `dsh-mcp-panel` é o console por cima — lê fatos de `ctx.mcpManager`, do registro de ferramentas e do loader, se inscreve em `mcp-manager/status` para transições ao vivo e edita entradas do manager pelo serviço oficial de **Configurações** (`config.servers`). Linhas legadas de cliente mantêm o fluxo de fragmentos de `cordis.patch.yml`. As gravações ficam **desligadas por padrão**; quando ativadas explicitamente, ainda passam por verificações de acesso restrito ao proprietário e tokens de prévia de uso único, enquanto as gravações de patch legadas mantêm ainda o portão de consentimento, backups, reverificação pelo loader e rollback. Transporte e protocolo MCP continuam com a implementação oficial.

O painel é uma visão de runtime e de configuração: por servidor, transporte, destino, número de ferramentas, status de conexão, motivos de espera/falha, estado do OAuth, último erro, contagem de reconexões e histórico de conexão limitado, além de diagnósticos de saúde, navegador de Resources, console de teste de ferramentas ciente do schema, sondagem/reinício em lote, resumo de diagnósticos e auxiliar de templates de credencial. Entradas de configuração do manager são editáveis; linhas de servidor do manager e registros de plugins continuam sendo de responsabilidade de suas respectivas camadas.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%" alt="Estrutura do dsh-mcp-panel: o canal de leitura à esquerda coleta fatos do loader, do registro de ferramentas e do status ao vivo do manager, agrega e mascara tudo na fotografia servida a /mcp e à página de Plugins; o canal de escrita usa o serviço oficial de Configurações para entradas do manager e um caminho de fragmento somente-anexar para linhas legadas de cliente; a faixa superior devolve a configuração aplicada pelo loader">
</picture>

## Instalação em três passos

1. **Instale** (escolha um canal):

   ```sh
   # canal git (último main; equivalente a git+https://github.com/PerryLink/dsh-mcp-panel.git)
   dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
   # canal npm (versões publicadas)
   dsh plugin --profile web add dsh-mcp-panel
   # canal tarball: pnpm pack neste repo e depois
   dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz
   ```

   No canal git, o script `prepare` compila apenas com dependências de produção (`typescript` e `tsdown` são `dependencies` de propósito).

2. **Reinicie e confirme que a linha do perfil está montada**:

   ```sh
   dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
   ```

   Os padrões já funcionam; `cordis.patch.yml` documenta cada chave inline e a tabela de configuração abaixo lista todas as chaves.

3. **Abra o painel ou execute um comando**:

   Abra **Plugins → MCP**, ou execute:

   ```text
   /mcp
   /mcp everything tools
   /mcp everything health
   /mcp everything probe
   /mcp everything restart
   /mcp everything call echo '{"message": "hi"}'
   ```

**Desinstalar**: remova a linha `mcp-panel` de `cordis.patch.yml` (a superfície web a recarrega em quente), apague o pacote do `node_modules` do perfil e verifique com `dsh web --dump-config` que não resta nenhuma linha `mcp-panel`.

<details>
<summary>Instalar a partir do mercado do DSH Desktop</summary>

Todo plugin PerryLink está listado no mercado integrado do DSH Desktop: **Market → Sources → Add source → colar** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ selecionar**. A instalação ainda exige a verificação de identidade npm do mercado e a sua confirmação.

</details>

## Capacidades principais

`dsh-mcp-panel` é a camada de experiência sobre o cliente MCP oficial: status ao vivo do manager, gravações nativas de manager via Configurações, gravações legadas de patch reversíveis, ações de OAuth, templates de credencial e um console de teste ciente do schema.

- **Comando `/mcp`** — uma linha por servidor: transporte, destino, número de ferramentas, status de conexão (manager primeiro, com o seam legado `mcp/status` como reserva; `unknown` quando não observado), último erro, contagem de reconexões — legível pelo modelo, reconstruível do log de sessão, cinco idiomas de saída.
- **`/mcp <server> tools`** — nomes e descrições das ferramentas `mcp__*` visíveis para o modelo.
- **`/mcp <server> health`** — sugestões derivadas de autocorreção (ENOENT → dependência ausente, ECONNREFUSED, timeouts, 401/403/404, DNS, limite de taxa, reconexões esgotadas…); código de saída / fim do stderr rotulados honestamente como *pendente de suporte upstream* até que o cliente os exponha.
- **`/mcp <server> disable` / `enable`** — desliga ou volta a ligar uma linha de servidor sem editar o patch de perfil à mão.
- **`/mcp <server> restart`** — reinicia um servidor de propriedade do manager pelo manager oficial.
- **`/mcp <server> probe`** — uma sondagem de conectividade para esse servidor (trabalho em segundo plano; manager, streamable-http e stdio).
- **`/mcp <server> call <tool> [json]`** — chamada de teste pelo **pipeline oficial de ferramentas** (`ctx.tools.execute()`); política de permissões pré-execução, aprovação, guards e pós-execução continuam valendo.
- **Aba Plugins → MCP** — cartões de status com badges, diagnósticos, OAuth, sondagens, CRUD de servidores, console de teste de ferramentas, histórico de conexão, sondagem/reinício em lote e uma ação de resumo de diagnósticos.
- **CRUD nativo de manager** — adicionar/editar/ativar/desativar/remover entradas de `config.servers` pelo serviço oficial de Configurações, incluindo OAuth, atrasos de inicialização/fechamento/reconexão, tokens de prévia vinculados à revisão e detecção de conflitos. Linhas de servidor do manager registradas por plugins continuam somente leitura.
- **Visibilidade on-demand** — nomes de ferramentas anunciados pelo manager, mas ainda não carregados, aparecem no cartão do servidor; o banco de testes também mostra esquemas de saída e mantém um histórico de chamadas recentes.
- **CRUD de linhas legadas de cliente** — formulários de adicionar/editar/remover → `insert` para adicionar e substituições dirigidas por id (`- id:` + `name:` + `disabled:`/`config:`) para editar/remover → cópia para a área de transferência ou, quando as gravações são ativadas explicitamente, uma gravação vinculada a token atrás de um portão de consentimento (backups automáticos, reverificação pelo loader, rollback em caso de falha).
- **OAuth e credenciais** — abrir uma página de autorização, cancelar uma tentativa ou sair de um servidor OAuth do manager; valores de env/header podem referenciar `${credential:REF}` e o editor do manager pode armazenar um valor de referência pelo serviço oficial de credenciais (apenas o nome da referência é mostrado).
- **Navegação de Resources** — listagem de recursos, listagem de templates e leituras de URI somente leitura pelas ferramentas oficiais `list_mcp_resources` / `list_mcp_resource_templates` / `read_mcp_resource` (ligadas pelo serviço `@deepseek-ai/dsh-mcp-resources`); os resultados aparecem só na aba, nunca no contexto do modelo.
- **Diretório recomendado** — um catálogo comunitário embutido de servidores MCP (filesystem, git, github, fetch, playwright…); `catalogEntries` adiciona/substitui entradas, e `catalogToConfigInput` transforma uma em adição com um clique.
- **Importação/exportação de configuração** — `exportConfigs()` serializa entradas do manager e linhas legadas de servidor em um documento JSON versionado (uma linha `!!js` é exportada como `null` com um motivo); `importPreview()` analisa fragmentos `add` legados e `importManagerPreview()` transforma entradas do manager em operações de adição.
- **Console de teste de ferramentas** — servidor → ferramenta `mcp__*` → argumentos JSON → resultado JSON canônico + conteúdo renderizado; mostra o schema de entrada, pode preencher argumentos de exemplo e estima o custo de contexto; limitado por `trialMaxResultChars`; só no painel, nunca no contexto do modelo.
- **Idiomas da UI** — os dicionários da página de Plugins cobrem todos os idiomas do host (zh, en, ja, es, fr, de, ru, pt); a saída de `/mcp` suporta en, zh, es, pt e hi.

### Superfície de comandos e ferramentas

| Superfície | Tipo | Notas |
|---|---|---|
| `/mcp` | command | Linha de status por servidor; legível pelo modelo e reconstruível do log |
| `/mcp <server> tools` | command | Nomes e descrições de ferramentas `mcp__*` visíveis para o modelo |
| `/mcp <server> health` | command | Sugestões de autorrecuperação derivadas de texto de erro saneado |
| `/mcp <server> disable` / `enable` | command | Alterna uma linha de servidor no patch de perfil |
| `/mcp <server> restart` | command | Reinicia um servidor de propriedade do manager |
| `/mcp <server> probe` | command | Uma sondagem de conectividade (trabalho em segundo plano; manager/streamable-http/stdio) |
| `/mcp <server> call <tool> [json]` | command | Chamada de teste pelo pipeline oficial de ferramentas |
| `mcp_probe` | tool | Sondagem de conectividade opcional (trabalho em segundo plano; manager/streamable-http/stdio) |
| Plugins → MCP | slot de UI | Cartões de status, CRUD de manager/legado, OAuth, ações em lote e console de teste de ferramentas |
| `mcpPanel` Typert Remote | service | Snapshot, prévias e gravações de manager/patch, OAuth e comandos de credencial |

### Exemplos

![dsh-mcp-panel: animação real da UI (Plugins -> MCP na GUI web do DSH)](https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-demo-real.gif)

*Animação real da UI (não é um mockup nem sintética): captura da aba Plugins -> MCP da GUI web do DSH ao expandir o servidor `c2-demo` do MCP manager oficial, mostrando `2 Tools` e o inventário de ferramentas (2026-12-13, 960×540, 10 fps, 7,7 s; capturada antes dos controles de gravação/OAuth da 0.7).*

Estes são os pontos de entrada reais do plugin; instale uma vez e chame um.

**Exemplo detalhado** — comando `/mcp github tools`, saída:

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

*Observed from `plugins/dsh-mcp-panel/tests/command.spec.ts:99-110; renderer at src/command.ts:352-360`*

**Ramo de falha** — entrada:

```text
/mcp nope tools
```

Saída:

```text
Unknown MCP server "nope" (configured: github)
```

*Observed from `plugins/dsh-mcp-panel/src/command.ts:104-105; plugins/dsh-mcp-panel/tests/command.spec.ts:152-157`*

**Exemplos curtos**: `/mcp <server> tools` · `/mcp <server> health`

## Arquitetura: o cliente oficial = ponte, este plugin = console

[`@deepseek-ai/dsh-mcp-manager`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-manager) (o perfil padrão da 0.3) e [`@deepseek-ai/dsh-mcp-client`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-client) (linhas independentes/legadas) são a **única ponte**: o manager mantém `config.servers`, e o cliente conecta o transporte, sincroniza ferramentas e registra os nomes `mcp__<server>__<tool>`. Este plugin nunca os substitui — é a **camada de experiência** por cima:

```text
                    ┌────────────────────────────────────────────┐
profile            │  cordis.yml / cordis.patch.yml             │
 composition        │   - id: mcp                                 │
 (manager row or    │     name: '@deepseek-ai/dsh-mcp-manager'    │
  legacy rows)      │     config: { servers: { … } }              │
                    │   - id: mcp-github (legacy fallback)        │
                    │     name: '@deepseek-ai/dsh-mcp-client'     │
                    │     config: { serverName, transport, … }    │
                    │   - id: mcp-panel                           │
                    │     name: dsh-mcp-panel   ◄── this plugin   │
                    └───────────────┬────────────────────────────┘
                                    │
        ┌───────────────────────────┴───────────────────────────┐
        │                                                        │
   ┌────▼──────────────┐        ┌───────────────────────────┐    │
   │ @deepseek-ai/dsh- │        │ dsh-mcp-panel (console)   │    │
   │ mcp-manager/client│        │                           │    │
   │ • transport       │        │ • /mcp command            │    │
   │ • tool sync       │        │ • Plugins → MCP tab:      │    │
   │ • mcp__* tools    │◄──────►│   CRUD, OAuth, trial      │    │
   │ • lifecycle/oauth │ status │ • health diagnostics      │    │
   └───────────────────┘        │ • probes, capabilities    │    │
                                └───────────────────────────┘    │
```

Prioridade das fontes de dados: o manager MCP oficial (`ctx.mcpManager`, incluindo `config.servers` e registros de plugins, com status ao vivo de `mcp-manager/status` e do fluxo `watch`) → linhas independentes de `@deepseek-ai/dsh-mcp-client` (a reserva para perfis antigos; o status delas vem do seam de observabilidade `mcp/status`, detectado dinamicamente — evento + serviço de consulta `mcpStatus`). O estado vazio distingue «nenhum servidor configurado» de «um manager está composto, mas este painel não consegue ler a API de servidores dele». O registro de ferramentas e o loader ainda fornecem o inventário de ferramentas e os fatos de configuração. Gravações de entradas do manager passam pelo `config.servers` do serviço oficial de Configurações; gravações de linhas legadas de cliente caem na camada de patch do perfil. Todas as gravações ficam desligadas por padrão e, quando ativadas, permanecem restritas ao proprietário com tokens de prévia de uso único; linhas legadas mantêm ainda o portão de consentimento, backups e verificação. Transporte e protocolo permanecem intactos.

### Console vs. cordis.yml escrito à mão

| | cordis.yml à mão | Console dsh-mcp-panel |
|---|---|---|
| Adicionar servidor | Editar YAML, cuidar de indentação/aspas | Manager: Configurações gravam `config.servers`; legado: fragmento de patch → **copiar** ou **gravar** (desligado por padrão; quando ativado: vinculado a token, com portão de consentimento, backup automático) |
| Editar servidor | Editar YAML, reiniciar/recarga em quente | Manager: formulário grava pelo serviço oficial de Configurações, preservando segredos não alterados; legado: fragmento de patch/substituição dirigida por id |
| Remover servidor | Apagar a linha | Manager: remoção real de `config.servers`; legado: substituição `- id:` + `disabled: true` (reativável a qualquer momento) |
| Ver status | Ler logs | Badges + motivos de espera/falha + reconexões + último erro + histórico limitado, fluxo ao vivo do manager |
| Testar ferramenta | Pedir ao modelo para chamar | Console de teste → pipeline oficial `ctx.tools.execute()` (permissões e aprovação continuam valendo) |
| Diagnosticar falhas | grep nos logs | `/mcp <server> health` com sugestões derivadas |
| Erros | Reverter à mão | Gravações do manager usam verificações de conflito de revisão das Configurações; gravações legadas anexam com backups com carimbo de tempo e fazem rollback quando a verificação falha |

O caminho do manager é o serviço oficial de Configurações; a saída legada continua sendo o vocabulário de `cordis.patch.yml` que você escreveria à mão, gerado, pré-visualizado e aplicado com segurança.

## Configuração

Todos os ajustes são campos Schemastery `Config` (alteráveis pelo cordis.yml). Uma substituição dirigida por id troca a linha inteira: repita todas as chaves de que precisa. `cordis.patch.yml` documenta cada chave inline.

Chaves mais usadas:

| Chave | Padrão | Significado |
|---|---|---|
| `probeEnabled` | `true` | Registra a ferramenta de trabalho em segundo plano `mcp_probe` (resultados só no painel) |
| `probeTimeoutMs` | `10000` | Timeout por sonda em ms |
| `outputLanguage` | `en` | Idioma de saída de `/mcp`: `en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | Chave geral: bloqueia gravações do manager via Configurações, gravações de patch legadas, início/saída de OAuth e armazenamento de credenciais até ser definido explicitamente `true` (status somente leitura e cópia de fragmentos legados sempre funcionam) |
| `allowUnattendedWrites` | `false` | Permite gravações na página de Plugins sem agente em execução; `true` confia em todo caminho de código dessa página |
| `writeVerifyEnabled` | `true` | Re-verifica cada escrita contra o estado reaplicado pelo loader antes de reportar sucesso |
| `backupCount` | `5` | Backups de `cordis.patch.yml` mantidos por escrita |

<details>
<summary>Tabela de configuração completa (16 chaves)</summary>

| Chave | Padrão | Significado |
|---|---|---|
| `probeEnabled` | `true` | Registra a ferramenta de trabalho em segundo plano `mcp_probe` (resultados só no painel) |
| `probeTimeoutMs` | `10000` | Timeout por sonda em ms |
| `maxProbes` | `10` | Registros de sonda exibidos no painel |
| `refreshIntervalMs` | `0` | Atualização sugerida do painel em ms; `0` = sob demanda |
| `outputLanguage` | `en` | Idioma de saída de `/mcp`: `en \| zh \| es \| pt \| hi` |
| `passiveProbeEnabled` | `false` | Sonda periodicamente servidores streamable-http |
| `passiveProbeIntervalMs` | `60000` | Intervalo da sonda passiva em ms |
| `trialEnabled` | `true` | Console de teste de ferramentas (aba de Plugins + `/mcp call`) |
| `trialTimeoutMs` | `120000` | Prazo do lado do painel por chamada de teste em ms |
| `trialMaxResultChars` | `60000` | Limite do payload de resultado de teste em caracteres |
| `writeEnabled` | `false` | Chave geral: bloqueia gravações do manager via Configurações, gravações de patch legadas, início/saída de OAuth e armazenamento de credenciais até ser definido explicitamente `true` (status somente leitura e cópia de fragmentos legados sempre funcionam) |
| `allowUnattendedWrites` | `false` | Permite gravações na página de Plugins sem agente em execução; `true` confia em todo caminho de código dessa página |
| `writeVerifyEnabled` | `true` | Re-verifica cada escrita contra o estado reaplicado pelo loader antes de reportar sucesso |
| `writeVerifyTimeoutMs` | `3000` | Orçamento de polling para a verificação de escrita em ms |
| `backupCount` | `5` | Backups de `cordis.patch.yml` mantidos por escrita |
| `catalogEntries` | `[]` | Sobreposição do usuário no diretório recomendado: entradas são adicionadas e uma com o mesmo `id` substitui a embutida |

</details>

Exemplo de substituição no patch do seu perfil:

```yaml
- insert:
    - id: mcp-panel
      name: dsh-mcp-panel
      config:
        probeEnabled: false
        outputLanguage: zh
        writeVerifyTimeoutMs: 5000
        backupCount: 10
```

## FAQ

<details>
<summary>O status de conexão é ao vivo? O que aparece quando nada é observado?</summary>

No perfil padrão da 0.3, o status vem do evento `mcp-manager/status` do manager oficial e do fluxo ao vivo `ctx.mcpManager.watch`; o painel mostra as fases connecting/connected/waiting-credentials/waiting-authorization/failed/disabled, motivos de espera, estado do OAuth, contagens de reconexão e último erro. Apenas perfis mais antigos, sem manager, recorrem ao seam `mcp/status`, detectado dinamicamente. Campos de conexão não observados leem `unknown` / `—`; códigos de saída e caudas de stderr continuam rotulados como *pendente de suporte upstream* até que o upstream os exponha.

</details>

<details>
<summary>O console reescreve meu cordis.patch.yml? E se uma escrita der errado?</summary>

Entradas do manager são gravadas pelo serviço oficial de Configurações (`config.servers`), sem reescrever YAML diretamente, e também ficam **desligadas por padrão**. Com `allowUnattendedWrites: false`, uma gravação na página de Plugins sem agente em execução precisa de aprovação. Gravações de linhas legadas de `@deepseek-ai/dsh-mcp-client` continuam sendo fragmentos somente-anexar: um patch de perfil pode adicionar um `command` stdio que o host executa, então ativar gravações equivale a permitir execução de código, e com um agente em execução a gravação precisa passar por `ctx.approval.request` e apenas `allowed-once` prossegue. Ambos os caminhos usam tokens de prévia de uso único vinculados à operação e à revisão/TTL, mas um token **não é prova de confirmação humana** — qualquer código que consiga gerar a prévia pode obter um. Gravações legadas mantêm os `backupCount` backups mais recentes e são reverificadas contra o estado reaplicado pelo loader; se o loader não aplicou uma, o console restaura o backup e relata a falha. Gravações do manager dependem da verificação de conflito de revisão das Configurações e da validação do serviço oficial. Fragmentos continuam sempre copiáveis.

</details>

<details>
<summary>O conteúdo do painel chega ao contexto do modelo? Segredos ou headers podem vazar?</summary>

Não. O conteúdo do painel (cartões de status, CRUD, console de teste, navegador de Resources) aparece apenas na página de Plugins e nunca entra no contexto do modelo; só a saída de `/mcp` é legível pelo modelo e reconstruível do log de sessão. Credenciais em query de URL, senhas de userinfo, valores de header, bearer tokens e JWTs são redigidos antes de renderizar; os `headers` configurados e os **valores** de env/header nunca entram em nenhum snapshot (o editor vê apenas chaves). Armazenar uma credencial envia o valor somente ao serviço oficial de credenciais do Host, e a interface passa a mostrar apenas o nome da referência. Prévias de gravação do manager também mostram valores preservados como `***`.

</details>

<details>
<summary>Qual é a relação com o mcp-client oficial? Ele o substitui ou interfere?</summary>

Não os substitui. O manager/cliente oficiais são donos da ponte, do ciclo de vida da conexão, do registro de ferramentas, do OAuth e do protocolo. Este plugin lê o status deles, o registro de ferramentas e o loader; edita `config.servers` do manager pelo serviço oficial de Configurações, chama as APIs oficiais de OAuth/reinício do manager e grava fragmentos de patch apenas para linhas legadas. Ele não registra seções de prompt nem implementa transporte, fluxo OAuth ou protocolo MCP próprio.

</details>

## Limites de segurança

- **A ponte continua sendo a ponte.** Transporte, protocolo MCP e fluxos OAuth continuam no manager/cliente oficiais; este plugin inicia, cancela ou encerra a autorização apenas pela API de OAuth do manager.
- **Sem status falso.** Campos de conexão sem observações do upstream leem `unknown` / `—`; códigos de saída e caudas de stderr nunca são inventados.
- **Gravações desligadas por padrão, vinculadas em duas etapas e diagnosticáveis em caso de falha.** Gravações do manager passam pelo serviço oficial de Configurações (`config.servers`), com verificações de conflito de revisão e validação oficial. Gravações legadas anexam operações geradas, mantêm os `backupCount` backups mais recentes e são reverificadas contra o loader antes de relatar sucesso; um patch pulado nunca é lido como sucesso.
- **Modelo de confiança do caminho de gravação.** `writeEnabled` (padrão `false`) controla gravações do manager via Configurações, gravações legadas, início/saída de OAuth e armazenamento de credenciais. `allowUnattendedWrites` (padrão `false`) decide se a página de Plugins pode gravar **sem agente em execução**; com um agente em execução, a gravação precisa passar por `ctx.approval.request` e apenas `allowed-once` prossegue — nenhuma flag de "confirmado" declarada pelo chamador é confiável. Tokens de prévia de uso único garantem que prévia e gravação são a mesma operação revisada; eles **não são prova de confirmação humana**.
- **Sem injeção de prompt.** O painel não registra **nenhuma seção de prompt**; seu único texto voltado ao modelo são as duas descrições de ferramenta/comando.

## Permissões e dados

- **Permissões**: o manifest `dshWorkshop` declara `network:outbound` e `native-code:none`.
- **Dados**: os snapshots nunca carregam valores de configuração. Entradas do manager gravam pelo serviço oficial de Configurações e linhas legadas gravam patches somente-anexar (ambos desligados por padrão). Valores de credencial vão apenas ao serviço oficial de credenciais; snapshots, prévias e erros mostram apenas nomes de referência ou `***`. Credenciais em query de URL, senhas de userinfo, valores de header, bearer tokens e JWTs são redigidos antes de renderizar.

## Limitações conhecidas

- **Templates de prompt e assinaturas de recursos** estão pendentes de suporte upstream — o cliente oficial liga ferramentas e recursos, mas não prompts nem assinaturas.
- **Códigos de saída / caudas de stderr** são rotulados como *pendente de suporte upstream* até que o cliente os exponha.
- **Linhas e registros do manager são somente leitura** — entradas de `config.servers` são editáveis; linhas de servidor do manager e registros de plugins continuam sob responsabilidade de suas respectivas camadas.
- **Política allow/deny de ferramentas no registro** — continua com o host ou a camada de política superior; este painel não envolve o registro de ferramentas nem altera o conjunto de ferramentas visíveis da ponte oficial.
- **Diagnósticos de conexão são limitados** — o console nunca falsifica um estado de conexão; campos não observáveis leem `unknown` / `-1` / `—`; códigos de saída/caudas de stderr aguardam exposição upstream.
- **Gravações legadas são verificadas, não garantidas** — o console reverifica cada gravação legada contra o estado reaplicado pelo loader e restaura o backup quando ela não foi aplicada.

## Compatibilidade

| Superfície | Status |
|---|---|
| Harness | DeepSeek Harness `dsh-v0.3.0-rc.2` (verificado em 2026-12-15): `engines.dsh >=0.2.2-0 <0.4.0-0`; os caminhos do manager têm testes unitários e os caminhos de compatibilidade 0.2 permanecem. |
| Node | `^24.22.3 \|\| >=26.13.1` |
| Plataformas | Web GUI (face dupla: host + navegador) |
| Modelo | Qualquer (o conteúdo do painel não é contexto do modelo; só a saída de `/mcp` é legível pelo modelo) |

## Resources e Prompts

Resources já estão ligados upstream: o bundle base monta `@deepseek-ai/dsh-mcp-resources`, o cliente oficial registra o provedor de recursos de cada conexão em `ctx.mcpResources`, e esse pacote fornece as três ferramentas compartilhadas (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`). O console detecta dinamicamente o serviço e as ferramentas registradas, e oferece um navegador de Resources somente leitura (lista / templates / leitura de URI) em cada cartão de servidor: cada chamada passa pelo pipeline OFICIAL de ferramentas e os resultados nunca entram no contexto do modelo.

Os **templates de prompt** MCP e as **assinaturas de recursos** seguem adiados upstream; o quadro de capacidades marca Prompts como **pendente de suporte upstream**.

## Ecossistema e qualidade

- [Espelho Gitee](https://gitee.com/perrylink/dsh-mcp-panel) (espelho de sincronização; o GitHub é o canônico)
- [Página do plugin no dshfind](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel) (instalações e ranking)
- [Relatório OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel) (alimentado por [.github/workflows/scorecard.yml](.github/workflows/scorecard.yml))
- [Relatório de verificação dsh-plugin-doctor](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章) (alimentado por [.github/workflows/plugin-doctor.yml](.github/workflows/plugin-doctor.yml))
- [DSH Market](https://dsh.market/) (listado)
- **Canal 1024 store**: `npm i -g dsh1024` uma vez, depois `dsh1024 plugin --profile web add dsh-mcp-panel` (conta para o ranking de instalações do [deepseek1024.com](https://deepseek1024.com))
- [Base de conhecimento do ecossistema](https://perrylink.github.io/dsh-plugin-guide/) — dados medidos, não marketing: guia de desenvolvimento de plugins · dados de seleção de plugins · critérios de manutenção

## Desenvolvimento

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm pack
pnpm run check:readmes
# real-web-profile smoke: pre-seed DSH_VERIFY_HOME with the packed plugin first
DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json \
  DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs
```

`pnpm run typecheck` resolve as faces de tipos frescas do checkout local do harness pelos `paths` do tsconfig, enquanto `typecheck:ci` resolve as faces publicadas no npm `0.3.0-rc.2`; ambas devem ficar verdes. `scripts/verify-headless.mjs` sobe o perfil web real e imprime a saída exata de `/mcp`. Publicação: `node scripts/release.mjs <x.y.z>` roda o portão completo, faz commit e marca `v<x.y.z>` localmente (nunca faz push).

As imagens do README são geradas programaticamente por [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) (Pillow desenha o hero, o diagrama SVG é escrito à mão): o hero grava `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp`, a figura de estrutura grava `docs/assets/dsh-mcp-panel-flow-v5-{light,dark}.svg`, e o script pode ser reexecutado com segurança. Desde 2026-12-13 o hero é uma captura real, [`docs/assets/dsh-mcp-panel-hero-real.png`](docs/assets/dsh-mcp-panel-hero-real.png) (DSH Web GUI 0.3.0-rc.1, 1440×900); desde 2026-12-13 a animação de demonstração também é uma captura real da UI, [`docs/assets/dsh-mcp-panel-demo-real.gif`](docs/assets/dsh-mcp-panel-demo-real.gif) (mesma captura, 960×540, 10 fps, 25 quadros), e os antigos hero webp de tema duplo e o gif de demonstração anterior são mantidos como mockups ilustrativos.

Topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `deepseek`, `cordis`, `mcp`, `mcp-client`, `observability`, `panel`

## Família e agradecimentos

Este projeto faz parte da família de plugins do DeepSeek Harness da [PerryLink](https://github.com/PerryLink) (todos Apache-2.0). Se for útil, **uma estrela ajuda a próxima pessoa a encontrá-lo** — nada fica bloqueado por trás dela.

- [@PerryLink](https://github.com/PerryLink) — criador e mantenedor.
- [@xiaoyuyu6420](https://github.com/xiaoyuyu6420) — diagnosticou as devDependencies do cliente que faltavam por trás das falhas de build em checkout limpo (PR #5).
- [@feiler0](https://github.com/feiler0) — contribuiu a sonda de servidores MCP stdio (um handshake MCP initialize por stdin/stdout) (PR #7, mesclado como PR #15).

<details>
<summary>Expandir todos os plugins</summary>

| Plugin | Status |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 RETIRADO — ver o README do repositório |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** | 🧊 CONGELADO — ver o README do repo |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-drill-script-check](https://github.com/PerryLink/dsh-drill-script-check)** |  |
| **[dsh-eia-guide-check](https://github.com/PerryLink/dsh-eia-guide-check)** |  |
| **[dsh-emergency-plan](https://github.com/PerryLink/dsh-emergency-plan)** |  |
| **[dsh-essay-rubric-check](https://github.com/PerryLink/dsh-essay-rubric-check)** |  |
| **[dsh-evidence-check](https://github.com/PerryLink/dsh-evidence-check)** |  |
| **[dsh-export-ctl-check](https://github.com/PerryLink/dsh-export-ctl-check)** |  |
| **[dsh-fast](https://github.com/PerryLink/dsh-fast)** |  |
| **[dsh-fmea-table-check](https://github.com/PerryLink/dsh-fmea-table-check)** |  |
| **[dsh-forecast-penalty](https://github.com/PerryLink/dsh-forecast-penalty)** |  |
| **[dsh-fund-research](https://github.com/PerryLink/dsh-fund-research)** |  |
| **[dsh-github-bot](https://github.com/PerryLink/dsh-github-bot)** |  |
| **[dsh-gongwen-flow-check](https://github.com/PerryLink/dsh-gongwen-flow-check)** |  |
| **[dsh-gongwen-word-check](https://github.com/PerryLink/dsh-gongwen-word-check)** |  |
| **[dsh-guard-plan-qc](https://github.com/PerryLink/dsh-guard-plan-qc)** |  |
| **[dsh-hazchem-check](https://github.com/PerryLink/dsh-hazchem-check)** |  |
| **[dsh-hazplan-check](https://github.com/PerryLink/dsh-hazplan-check)** |  |
| **[dsh-hidden-risk-map](https://github.com/PerryLink/dsh-hidden-risk-map)** |  |
| **[dsh-hs-classify](https://github.com/PerryLink/dsh-hs-classify)** |  |
| **[dsh-icd-rule-check](https://github.com/PerryLink/dsh-icd-rule-check)** |  |
| **[dsh-industry-research](https://github.com/PerryLink/dsh-industry-research)** |  |
| **[dsh-lawcite-adapter](https://github.com/PerryLink/dsh-lawcite-adapter)** |  |
| **[dsh-laya](https://github.com/PerryLink/dsh-laya)** |  |
| **[dsh-lc-doc-check](https://github.com/PerryLink/dsh-lc-doc-check)** |  |
| **[dsh-learning-gap-check](https://github.com/PerryLink/dsh-learning-gap-check)** |  |
| **[dsh-library](https://github.com/PerryLink/dsh-library)** |  |
| **[dsh-local-ai](https://github.com/PerryLink/dsh-local-ai)** |  |
| **[dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions)** |  |
| **[dsh-mask](https://github.com/PerryLink/dsh-mask)** |  |
| **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)** |  |
| **[dsh-medrec-qc](https://github.com/PerryLink/dsh-medrec-qc)** |  |
| **[dsh-memento](https://github.com/PerryLink/dsh-memento)** | 🧊 CONGELADO — ver o README do repo |
| **[dsh-nsfc-form-check](https://github.com/PerryLink/dsh-nsfc-form-check)** |  |
| **[dsh-nurse-record-check](https://github.com/PerryLink/dsh-nurse-record-check)** |  |
| **[dsh-observe](https://github.com/PerryLink/dsh-observe)** |  |
| **[dsh-origin-rvc-check](https://github.com/PerryLink/dsh-origin-rvc-check)** |  |
| **[dsh-ota-review-check](https://github.com/PerryLink/dsh-ota-review-check)** |  |
| **[dsh-output-styles](https://github.com/PerryLink/dsh-output-styles)** |  |
| **[dsh-paper-doc-adapter](https://github.com/PerryLink/dsh-paper-doc-adapter)** |  |
| **[dsh-param-repair](https://github.com/PerryLink/dsh-param-repair)** |  |
| **[dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules)** |  |
| **[dsh-permit-report-check](https://github.com/PerryLink/dsh-permit-report-check)** |  |
| **[dsh-phocinae](https://github.com/PerryLink/dsh-phocinae)** |  |
| **[dsh-phone-inbox](https://github.com/PerryLink/dsh-phone-inbox)** |  |
| **[dsh-pipeline-check](https://github.com/PerryLink/dsh-pipeline-check)** |  |
| **[dsh-pleading-draft](https://github.com/PerryLink/dsh-pleading-draft)** |  |
| **[dsh-policy-brief-draft](https://github.com/PerryLink/dsh-policy-brief-draft)** |  |
| **[dsh-power-loss-split](https://github.com/PerryLink/dsh-power-loss-split)** |  |
| **[dsh-power-ticket-check](https://github.com/PerryLink/dsh-power-ticket-check)** |  |
| **[dsh-ppap-check](https://github.com/PerryLink/dsh-ppap-check)** |  |
| **[dsh-primer](https://github.com/PerryLink/dsh-primer)** |  |
| **[dsh-protest-deadline](https://github.com/PerryLink/dsh-protest-deadline)** |  |
| **[dsh-railway-window](https://github.com/PerryLink/dsh-railway-window)** |  |
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** | 🧊 CONGELADO — ver o README do repo |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 RETIRADO — ver o README do repositório |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 RETIRADO — ver o README do repositório |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## Licença

[LICENSE](LICENSE) (Apache License 2.0) © 2026 dsh-mcp-panel contributors

<p align="center"><sub>Apache-2.0 · Plugin da comunidade, sem afiliação com a DeepSeek.</sub></p>
