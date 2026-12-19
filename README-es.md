<div align="center">

<a href="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png"><img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png" width="100%" alt="Captura real de dsh-mcp-panel: Plugins -> MCP en DSH Web GUI — el servidor c2-demo Connected con 2 Tools; al expandirlo muestra Source: MCP manager, los campos de estado, el destino stdio y el inventario de herramientas"></a>

*Captura real (2026-12-13, DSH Web GUI 1440×900): renderizada por el dsh-mcp-panel real, con el servidor provisto por el MCP manager oficial. El hero ilustrativo de doble tema anterior se conserva en `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp`.*

# dsh-mcp-panel

Versión actual `0.7.3`.

**Inspecciona, gestiona y prueba llamadas a servidores MCP desde una sola página de Plugins — estado en vivo, escrituras mediante Settings oficiales, OAuth y diagnósticos honestos.**

La consola de gestión del cliente MCP oficial de DeepSeek Harness: inspecciona el estado en vivo, gestiona servidores en **Plugins → MCP**, se ocupa de OAuth y prueba llamadas a herramientas en lugar de escribir YAML a mano.

Última verificación: DeepSeek Harness `dsh-v0.3.0-rc.4` (2026-12-18).

[Instalar](#instalación-en-tres-pasos) · [Configuración](#configuración) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.2%20%3C0.4.0-4B67B4?style=flat-square&labelColor=2B3245)](#compatibilidad)
[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%5E24.22%20%7C%7C%20%3E%3D26.13-339933?style=flat-square&labelColor=2B3245)](#compatibilidad)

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

<sub>Repositorio oficial mantenido por PerryLink: <https://github.com/PerryLink/dsh-mcp-panel> (Gitee es un espejo). Plugin de la comunidad, no afiliado a DeepSeek.</sub>

## Qué es

El manager y el cliente MCP oficiales son el puente: el manager de 0.3 posee un conjunto de entradas `config.servers`, y cada entrada del manager o fila independiente de `@deepseek-ai/dsh-mcp-client` conecta el transporte, sincroniza las herramientas y registra los nombres `mcp__<server>__<tool>`. `dsh-mcp-panel` es la consola construida encima: lee hechos de `ctx.mcpManager`, del registro de herramientas y del loader, se suscribe a `mcp-manager/status` para las transiciones en vivo y edita las entradas del manager a través del servicio **Settings** oficial (`config.servers`). Las filas heredadas de cliente conservan el flujo de fragmentos de `cordis.patch.yml`. Las escrituras están **desactivadas por defecto**; cuando se activan explícitamente, siguen pasando por comprobaciones de propietario y tokens de vista previa de un solo uso, mientras que las escrituras de patch heredadas mantienen además la puerta de consentimiento, las copias de seguridad, la re-verificación del loader y la reversión. El transporte y el protocolo MCP siguen en la implementación oficial.

El panel es una vista de runtime y configuración: por servidor, transporte, destino, número de herramientas, estado de conexión, motivos de espera/fallo, estado de OAuth, último error, número de reconexiones e historial de conexión acotado, además de diagnósticos de salud, un navegador de Resources, una consola de prueba de herramientas consciente del esquema, sondas y reinicios en lote, un resumen de diagnósticos y un asistente de plantillas de credenciales. Las entradas de configuración gestionadas por el manager son editables; las filas de servidor y los registros de plugins del manager siguen siendo propiedad de sus respectivas capas.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%" alt="Estructura de dsh-mcp-panel: el canal de lectura de la izquierda recoge hechos del loader, del registro de herramientas y del estado en vivo del manager, los agrega y los anonimiza en la instantánea que se sirve a /mcp y a la página de Plugins; el canal de escritura usa el servicio Settings oficial para las entradas del manager y una ruta de fragmentos de solo-anexar para las filas heredadas de cliente; la banda superior devuelve la configuración aplicada a través del loader">
</picture>

## Instalación en tres pasos

1. **Instala** (elige un canal):

   ```sh
   # canal git (último main; equivalente a git+https://github.com/PerryLink/dsh-mcp-panel.git)
   dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
   # canal npm (versiones publicadas)
   dsh plugin --profile web add dsh-mcp-panel
   # canal tarball: pnpm pack en este repo y luego
   dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz
   ```

   En el canal git, el script `prepare` construye solo con dependencias de producción (`typescript` y `tsdown` son `dependencies` a propósito).

2. **Reinicia y confirma que la fila del perfil está montada**:

   ```sh
   dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
   ```

   Los valores por defecto ya sirven; `cordis.patch.yml` documenta cada clave inline y la tabla de configuración de abajo lista todas las claves.

3. **Abre el panel o ejecuta un comando**:

   Abre **Plugins → MCP**, o ejecuta:

   ```text
   /mcp
   /mcp everything tools
   /mcp everything health
   /mcp everything probe
   /mcp everything restart
   /mcp everything call echo '{"message": "hi"}'
   ```

**Desinstalar**: elimina la fila `mcp-panel` de `cordis.patch.yml` (la superficie web la recarga en caliente), borra el paquete del `node_modules` del perfil y verifica con `dsh web --dump-config` que no quede ninguna fila `mcp-panel`.

<details>
<summary>Instalar desde el mercado de DSH Desktop</summary>

Todos los plugins de PerryLink pueden explorarse en el mercado integrado de DSH Desktop: **Market → Sources → Add source → pegar** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ seleccionarlo**. La instalación sigue pasando por la verificación de identidad npm del mercado y tu confirmación.

</details>

## Capacidades clave

`dsh-mcp-panel` es la capa de experiencia sobre el cliente MCP oficial: estado en vivo del manager, escrituras del manager nativas de Settings, escrituras de patch heredadas reversibles, acciones de OAuth, plantillas de credenciales y una consola de prueba consciente del esquema.

- **Comando `/mcp`** — una fila por servidor: transporte, destino, número de herramientas, estado de conexión (primero el manager, con el seam `mcp/status` heredado como reserva; `unknown` cuando no se observa), último error, número de reconexiones — legible por el modelo, reconstruible del log de sesión, cinco idiomas de salida.
- **`/mcp <server> tools`** — nombres y descripciones de las herramientas `mcp__*` visibles para el modelo.
- **`/mcp <server> health`** — sugerencias de autocuración derivadas (ENOENT → dependencia faltante, ECONNREFUSED, timeouts, 401/403/404, DNS, límite de velocidad, reconexiones agotadas…); el código de salida / la cola de stderr se etiquetan honestamente como *pendientes de soporte upstream* hasta que el cliente los exponga.
- **`/mcp <server> disable` / `enable`** — apaga o vuelve a encender una fila de servidor sin editar a mano el patch del perfil.
- **`/mcp <server> restart`** — reinicia un servidor gestionado por el manager a través del manager oficial.
- **`/mcp <server> probe`** — una sonda de conectividad para ese servidor (trabajo en segundo plano; manager, streamable-http y stdio).
- **`/mcp <server> call <tool> [json]`** — llamada de prueba a través del **pipeline oficial de herramientas** (`ctx.tools.execute()`); se aplican la política de permisos pre-ejecución, la aprobación, los guards y el post-ejecución.
- **Pestaña Plugins → MCP** — tarjetas de estado con insignias, diagnósticos, OAuth, sondas, CRUD de servidores, consola de prueba de herramientas, historial de conexión, sondas/reinicio en lote y una acción para copiar un resumen de diagnósticos.
- **CRUD nativo del manager** — añadir/editar/habilitar/deshabilitar/eliminar entradas de `config.servers` a través del servicio Settings oficial, incluidos OAuth, retardos de inicio/cierre/reconexión, tokens de vista previa ligados a la revisión y detección de conflictos. Las filas de servidor del manager registradas por plugins siguen siendo de solo lectura.
- **Visibilidad on-demand** — los nombres de herramientas que el manager anuncia pero aún no están cargados se listan en la tarjeta del servidor; el banco de pruebas también muestra esquemas de salida y conserva un historial de llamadas recientes.
- **CRUD de filas heredadas de cliente** — formularios de alta/edición/borrado → `insert` para añadir y anulaciones dirigidas por id (`- id:` + `name:` + `disabled:`/`config:`) para editar/eliminar → copia al portapapeles o, una vez habilitadas explícitamente las escrituras, una escritura ligada a token tras una puerta de consentimiento (copias automáticas, re-verificación del loader, reversión en caso de fallo).
- **OAuth y credenciales** — abre una página de autorización, cancela un intento o cierra sesión en servidores con OAuth del manager; los valores de env/header pueden referenciar `${credential:REF}` y el editor del manager puede guardar un valor de referencia a través del servicio de credenciales oficial (solo se muestra el nombre de la referencia).
- **Navegación de Resources** — listado de recursos, listado de plantillas y lecturas de URI de solo lectura mediante las herramientas oficiales `list_mcp_resources` / `list_mcp_resource_templates` / `read_mcp_resource` (puenteadas por el servicio `@deepseek-ai/dsh-mcp-resources`); los resultados se muestran solo en la pestaña, nunca en el contexto del modelo.
- **Directorio recomendado** — un catálogo comunitario integrado de servidores MCP (filesystem, git, github, fetch, playwright…); `catalogEntries` añade o sustituye entradas, y `catalogToConfigInput` convierte una en un alta de un clic.
- **Importación/exportación de configuración** — `exportConfigs()` serializa las entradas del manager y las filas heredadas de servidores en un documento JSON versionado (una fila `!!js` se exporta como `null` con un motivo); `importPreview()` analiza fragmentos `add` heredados e `importManagerPreview()` convierte las entradas del manager en operaciones de alta.
- **Consola de prueba de herramientas** — servidor → herramienta `mcp__*` → argumentos JSON → resultado JSON canónico + contenido renderizado; muestra el esquema de entrada, puede rellenar argumentos de ejemplo y estima el coste de contexto; limitada por `trialMaxResultChars`; solo panel, nunca contexto del modelo.
- **Idiomas de la interfaz** — los diccionarios de la página de Plugins cubren todos los idiomas del host (zh, en, ja, es, fr, de, ru, pt); la salida de `/mcp` admite en, zh, es, pt e hi.

### Superficie de comandos y herramientas

| Superficie | Tipo | Notas |
|---|---|---|
| `/mcp` | command | Fila de estado por servidor; legible por el modelo y reconstruible del log |
| `/mcp <server> tools` | command | Nombres y descripciones de herramientas `mcp__*` visibles para el modelo |
| `/mcp <server> health` | command | Sugerencias de autocuración derivadas de texto de error saneado |
| `/mcp <server> disable` / `enable` | command | Alterna una fila de servidor en el patch del perfil |
| `/mcp <server> restart` | command | Reinicia un servidor gestionado por el manager |
| `/mcp <server> probe` | command | Una sonda de conectividad (trabajo en segundo plano; manager/streamable-http/stdio) |
| `/mcp <server> call <tool> [json]` | command | Llamada de prueba a través del pipeline oficial de herramientas |
| `mcp_probe` | tool | Sonda de conectividad opcional (trabajo en segundo plano; manager/streamable-http/stdio) |
| Pestaña Plugins → MCP | UI slot | Tarjetas de estado, CRUD manager/heredado, OAuth, acciones en lote y consola de prueba de herramientas |
| `mcpPanel` Typert Remote | service | Instantánea, vistas previas y escrituras de manager/patch, OAuth y comandos de credenciales |

### Ejemplos

![dsh-mcp-panel: animación real de la UI (Plugins -> MCP en la GUI web de DSH)](https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-demo-real.gif)

*Animación real de la UI (no es un mockup ni sintética): captura de la pestaña Plugins -> MCP de la GUI web de DSH al expandir el servidor `c2-demo` del MCP manager oficial, con `2 Tools`, el inventario de herramientas (2026-12-13, 960×540, 10 fps, 7,7 s; capturada antes de los controles de escritura/OAuth de la 0.7).*

Estos son los puntos de entrada reales del plugin; instala una vez y llama a uno.

**Ejemplo detallado** — comando `/mcp github tools`, salida:

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

*Observed from `plugins/dsh-mcp-panel/tests/command.spec.ts:99-110; renderer at src/command.ts:352-360`*

**Rama de fallo** — entrada:

```text
/mcp nope tools
```

Salida:

```text
Unknown MCP server "nope" (configured: github)
```

*Observed from `plugins/dsh-mcp-panel/src/command.ts:104-105; plugins/dsh-mcp-panel/tests/command.spec.ts:152-157`*

**Ejemplos breves**: `/mcp <server> tools` · `/mcp <server> health`

## Arquitectura: el cliente oficial = puente, este plugin = consola

[`@deepseek-ai/dsh-mcp-manager`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-manager) (el perfil estándar de 0.3) y [`@deepseek-ai/dsh-mcp-client`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-client) (filas independientes/heredadas) son el **único puente**: el manager posee `config.servers`, y el cliente conecta el transporte, sincroniza las herramientas y registra los nombres `mcp__<server>__<tool>`. Este plugin nunca los reemplaza: es la **capa de experiencia** construida encima:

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

Prioridad de fuentes de datos: el manager MCP oficial (`ctx.mcpManager`, incluidos `config.servers` y los registros de plugins, con estado en vivo de `mcp-manager/status` y el flujo `watch`) → filas independientes de `@deepseek-ai/dsh-mcp-client` (la reserva para perfiles antiguos; su estado viene del seam de observabilidad `mcp/status`, detectado por características — evento + servicio de consulta `mcpStatus`). El estado vacío distingue entre «no hay servidores configurados» y «hay un manager compuesto, pero este panel no puede leer su API de servidores». El registro de herramientas y el loader siguen aportando el inventario de herramientas y los hechos de configuración. Las escrituras de entradas del manager pasan por el `config.servers` del servicio Settings oficial; las escrituras de filas heredadas de cliente recaen en la capa de parches del perfil. Todas las escrituras están desactivadas por defecto y, una vez habilitadas, siguen siendo solo para el propietario y con tokens de vista previa de un solo uso; las filas heredadas mantienen además la puerta de consentimiento, las copias y la verificación. El transporte y el protocolo permanecen intactos.

### Consola vs. cordis.yml escrito a mano

| | cordis.yml a mano | Consola dsh-mcp-panel |
|---|---|---|
| Añadir servidor | Editar YAML, cuidar indentación/comillas | Manager: Settings escribe `config.servers`; heredado: fragmento de patch → **copiar** o **escribir** (desactivado por defecto; una vez habilitado: ligado a token, con puerta de consentimiento, copia automática) |
| Editar servidor | Editar YAML, reiniciar/recarga en caliente | Manager: el formulario escribe a través del servicio Settings oficial, conservando los secretos intactos; heredado: fragmento de patch/anulación dirigida por id |
| Eliminar servidor | Borrar la fila | Manager: eliminación real de `config.servers`; heredado: anulación `- id:` + `disabled: true` (re-habilitable en cualquier momento) |
| Ver estado | Leer logs | Insignias + motivos de espera/fallo + reconexiones + último error + historial acotado, flujo en vivo del manager |
| Probar herramienta | Pedir al modelo que la llame | Consola de prueba → pipeline oficial `ctx.tools.execute()` (los permisos y la aprobación siguen vigentes) |
| Diagnosticar fallos | grep en logs | `/mcp <server> health` con sugerencias de autocuración derivadas |
| Errores | Revertir a mano | Las escrituras del manager usan las comprobaciones de conflicto de revisión de Settings; las escrituras heredadas se añaden con copias de seguridad con marca de tiempo y se revierten cuando falla la verificación |

La ruta del manager es el servicio Settings oficial; la salida heredada sigue siendo el vocabulario de `cordis.patch.yml` que escribirías a mano, generado, previsualizado y aplicado de forma segura.

## Configuración

Todos los ajustes son campos Schemastery `Config` (modificables desde cordis.yml). Una anulación dirigida por id reemplaza la fila entera: reenumera todas las claves que necesites. `cordis.patch.yml` documenta cada clave inline.

Claves más usadas:

| Clave | Por defecto | Significado |
|---|---|---|
| `probeEnabled` | `true` | Registra la herramienta de trabajo en segundo plano `mcp_probe` (resultados solo en el panel) |
| `probeTimeoutMs` | `10000` | Timeout por sonda en ms |
| `outputLanguage` | `en` | Idioma de salida de `/mcp`: `en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | Interruptor maestro: las escrituras del manager mediante Settings, las escrituras de patch heredadas, el inicio/cierre de sesión de OAuth y el almacenamiento de credenciales siguen desactivados hasta poner `true` explícitamente (el estado de solo lectura y la copia de fragmentos heredados siempre funcionan) |
| `allowUnattendedWrites` | `false` | Permite escribir desde la página de Plugins sin un agente en ejecución; `true` confía en todo el código de esa página |
| `writeVerifyEnabled` | `true` | Re-verifica cada escritura contra el estado reaplicado por el loader antes de reportar éxito |
| `backupCount` | `5` | Copias de `cordis.patch.yml` conservadas por escritura |

<details>
<summary>Tabla de configuración completa (16 claves)</summary>

| Clave | Por defecto | Significado |
|---|---|---|
| `probeEnabled` | `true` | Registra la herramienta de trabajo en segundo plano `mcp_probe` (resultados solo en el panel) |
| `probeTimeoutMs` | `10000` | Timeout por sonda en ms |
| `maxProbes` | `10` | Registros de sonda mostrados en el panel |
| `refreshIntervalMs` | `0` | Refresco sugerido del panel en ms; `0` = bajo demanda |
| `outputLanguage` | `en` | Idioma de salida de `/mcp`: `en \| zh \| es \| pt \| hi` |
| `passiveProbeEnabled` | `false` | Sondea periódicamente servidores streamable-http |
| `passiveProbeIntervalMs` | `60000` | Intervalo de sonda pasiva en ms |
| `trialEnabled` | `true` | Consola de prueba de herramientas (pestaña de Plugins + `/mcp call`) |
| `trialTimeoutMs` | `120000` | Plazo del lado del panel por llamada de prueba en ms |
| `trialMaxResultChars` | `60000` | Límite del payload de resultado de prueba en caracteres |
| `writeEnabled` | `false` | Interruptor maestro: las escrituras del manager mediante Settings, las escrituras de patch heredadas, el inicio/cierre de sesión de OAuth y el almacenamiento de credenciales siguen desactivados hasta poner `true` explícitamente (el estado de solo lectura y la copia de fragmentos heredados siempre funcionan) |
| `allowUnattendedWrites` | `false` | Permite escribir desde la página de Plugins sin un agente en ejecución; `true` confía en todo el código de esa página |
| `writeVerifyEnabled` | `true` | Re-verifica cada escritura contra el estado reaplicado por el loader antes de reportar éxito |
| `writeVerifyTimeoutMs` | `3000` | Presupuesto de sondeo para la verificación de escritura en ms |
| `backupCount` | `5` | Copias de `cordis.patch.yml` conservadas por escritura |
| `catalogEntries` | `[]` | Superposición de usuario del directorio recomendado: las entradas se añaden y una con el mismo `id` sustituye a la integrada |

</details>

Ejemplo de anulación en el patch de tu perfil:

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
<summary>¿El estado de conexión es en vivo? ¿Qué se muestra cuando no hay observación?</summary>

En el perfil estándar de 0.3, el estado procede del evento `mcp-manager/status` del manager oficial y del flujo en vivo `ctx.mcpManager.watch`; el panel muestra las fases connecting/connected/waiting-credentials/waiting-authorization/failed/disabled, los motivos de espera, el estado de OAuth, los contadores de reconexión y el último error. Solo los perfiles antiguos sin manager recurren al seam `mcp/status`, detectado por características. Los campos de conexión no observados leen `unknown` / `—`; los códigos de salida y las colas de stderr permanecen etiquetados como *pendientes de soporte upstream* hasta que upstream los exponga.

</details>

<details>
<summary>¿La consola reescribe mi cordis.patch.yml? ¿Qué pasa si una escritura sale mal?</summary>

Las entradas del manager se escriben a través del servicio Settings oficial (`config.servers`), no reescribiendo YAML directamente, y también están **desactivadas por defecto**. Con `allowUnattendedWrites: false`, una escritura desde la página de Plugins sin agente en ejecución necesita aprobación. Las escrituras de filas heredadas de `@deepseek-ai/dsh-mcp-client` siguen siendo fragmentos de solo-anexar: un patch del perfil puede añadir un `command` stdio que el host lanza, así que habilitar las escrituras equivale en la práctica a permitir la ejecución de código; con un agente en ejecución, la escritura debe pasar por `ctx.approval.request` y solo `allowed-once` continúa. Ambas rutas usan tokens de vista previa de un solo uso ligados a la operación y a la revisión/TTL, pero un token **no es prueba de confirmación humana**: cualquier código que pueda previsualizar puede obtener uno. Las escrituras heredadas conservan las `backupCount` copias más recientes y se re-verifican contra el estado reaplicado por el loader; si el loader no aplicó una, la consola restaura la copia y reporta el fallo. Las escrituras del manager se apoyan en la comprobación de conflictos de revisión de Settings y en la validación del servicio oficial. Los fragmentos siempre se pueden copiar.

</details>

<details>
<summary>¿El contenido del panel llega al contexto del modelo? ¿Pueden filtrarse secretos o headers?</summary>

No. El contenido del panel (tarjetas de estado, CRUD, la consola de prueba, el navegador de Resources) se muestra solo en la página de Plugins y nunca entra en el contexto del modelo; solo la salida de `/mcp` es legible por el modelo y reconstruible del log de sesión. Las credenciales en query de URL, las contraseñas de userinfo, los valores de header, los bearer tokens y los JWT se redactan antes de renderizar; los `headers` configurados y los **valores** de env/header nunca entran en ninguna instantánea (el editor solo ve las claves). Al almacenar una credencial, el valor se envía solo al servicio de credenciales oficial del Host y la UI muestra después únicamente el nombre de la referencia. Las vistas previas de escritura del manager también muestran los valores preservados como `***`.

</details>

<details>
<summary>¿Qué relación tiene con el mcp-client oficial? ¿Lo sustituye o interfiere?</summary>

No los reemplaza. El manager/cliente oficiales son dueños del puente, del ciclo de vida de la conexión, del registro de herramientas, de OAuth y del protocolo. Este plugin lee su estado, el registro de herramientas y el loader; edita `config.servers` del manager a través de Settings oficiales, llama a las API oficiales de OAuth/reinicio del manager y escribe fragmentos de patch solo para las filas heredadas. No registra secciones de prompt ni implementa transporte, flujo OAuth o protocolo MCP propios.

</details>

## Límites de seguridad

- **El puente sigue siendo el puente.** El transporte, el protocolo MCP y los flujos OAuth permanecen en el manager/cliente oficiales; este plugin solo inicia, cancela o cierra sesión a través de la API OAuth del manager.
- **Sin estados falsos.** Los campos de conexión sin observación upstream leen `unknown` / `—`; los códigos de salida y las colas de stderr nunca se inventan.
- **Las escrituras están desactivadas por defecto, ligadas en dos pasos y son diagnosticables si fallan.** Las escrituras del manager pasan por Settings oficial (`config.servers`) con comprobaciones de conflicto de revisión y validación oficial. Las escrituras heredadas añaden operaciones generadas, conservan las `backupCount` copias más recientes y se re-verifican contra el loader antes de reportar éxito; un patch omitido nunca se lee como éxito.
- **Modelo de confianza de la ruta de escritura.** `writeEnabled` (por defecto `false`) controla las escrituras del manager mediante Settings, las escrituras heredadas, el inicio/cierre de sesión de OAuth y el almacenamiento de credenciales. `allowUnattendedWrites` (por defecto `false`) decide si la página de Plugins puede escribir **sin ningún agente en ejecución**; con un agente en ejecución, la escritura debe pasar por `ctx.approval.request` y solo `allowed-once` continúa: no se confía en ninguna marca de «confirmado» declarada por el llamante. Los tokens de vista previa de un solo uso garantizan que la vista previa y la escritura sean la misma operación revisada; **no son prueba de confirmación humana**.
- **Sin inyección de prompt.** El panel no registra **ninguna sección de prompt**; su único texto orientado al modelo son las dos descripciones de herramienta/comando.

## Permisos y datos

- **Permisos**: el manifest `dshWorkshop` declara `network:outbound` y `native-code:none`.
- **Datos**: las instantáneas nunca llevan valores de configuración. Las entradas del manager se escriben a través de Settings oficial y las filas heredadas escriben parches de solo-anexar (ambas desactivadas por defecto). Los valores de credenciales van solo al servicio de credenciales oficial; las instantáneas, vistas previas y errores muestran solo nombres de referencia o `***`. Las credenciales en query de URL, las contraseñas de userinfo, los valores de header, los bearer tokens y los JWT se redactan antes de renderizar.

## Limitaciones conocidas

- **Plantillas de prompt y suscripciones a recursos** están pendientes de soporte upstream: el cliente oficial puentea herramientas y recursos, pero no prompts ni suscripciones.
- **Códigos de salida / colas de stderr** se etiquetan como *pendientes de soporte upstream* hasta que el cliente los exponga.
- **Las filas y los registros del manager son de solo lectura** — las entradas de `config.servers` son editables; las filas de servidor y los registros de plugins del manager siguen siendo propiedad de sus respectivas capas.
- **Política allow/deny de herramientas en el registro** — sigue en manos del host o de la capa de política superior; este panel no envuelve el registro de herramientas ni cambia el conjunto de herramientas visibles del puente oficial.
- **Los diagnósticos de conexión están acotados** — la consola nunca falsifica un estado de conexión; los campos no observables leen `unknown` / `-1` / `—`; los códigos de salida y las colas de stderr esperan su exposición upstream.
- **Las escrituras heredadas se verifican, no se garantizan** — la consola re-verifica cada escritura heredada contra el estado reaplicado por el loader y restaura la copia cuando no se aplicó.

## Compatibilidad

| Superficie | Estado |
|---|---|
| Harness | DeepSeek Harness `dsh-v0.3.0-rc.4` (verificado el 2026-12-18): `engines.dsh >=0.2.2-0 <0.4.0-0`; las rutas del manager tienen pruebas unitarias y las rutas de compatibilidad con 0.2 se mantienen. |
| Node | `^24.22.3 \|\| >=26.13.1` |
| Plataformas | Web GUI (doble cara: host + navegador) |
| Modelo | Cualquiera (el contenido del panel no es contexto del modelo; solo la salida de `/mcp` es legible por el modelo) |

## Resources y Prompts

Resources SÍ está puenteado upstream: el bundle base monta `@deepseek-ai/dsh-mcp-resources`, el cliente oficial registra el proveedor de recursos de cada conexión en `ctx.mcpResources`, y ese paquete posee las tres herramientas compartidas (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`). La consola detecta por características el servicio y las herramientas registradas, y ofrece un navegador de Resources de solo lectura (lista / plantillas / lectura de URI) en cada tarjeta de servidor: cada llamada pasa por el pipeline OFICIAL de herramientas y los resultados nunca entran en el contexto del modelo.

Las **plantillas de prompt** MCP y las **suscripciones a recursos** siguen diferidas upstream; el tablero de capacidades marca Prompts como **pendiente de soporte upstream**.

## Ecosistema y calidad

- [Espejo de Gitee](https://gitee.com/perrylink/dsh-mcp-panel) (espejo sincronizado; GitHub es el canónico)
- [Página del plugin en dshfind](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel) (instalaciones y ranking)
- [Informe de OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel) (impulsado por [.github/workflows/scorecard.yml](.github/workflows/scorecard.yml))
- [Informe de verificación de dsh-plugin-doctor](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章) (impulsado por [.github/workflows/plugin-doctor.yml](.github/workflows/plugin-doctor.yml))
- [DSH Market](https://dsh.market/) (listado)
- **Canal de la tienda 1024**: `npm i -g dsh1024` una vez y luego `dsh1024 plugin --profile web add dsh-mcp-panel` (cuenta para el ranking de instalaciones de [deepseek1024.com](https://deepseek1024.com))
- [Base de conocimiento del ecosistema](https://perrylink.github.io/dsh-plugin-guide/) — datos medidos, no marketing: guía de desarrollo de plugins · datos de selección · criterios de mantenimiento

## Desarrollo

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm pack
pnpm run check:readmes
# real-web-profile smoke: pre-seed DSH_VERIFY_HOME with the packed plugin first
DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json \
  DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs
```

`pnpm run typecheck` resuelve las caras de tipos frescas del checkout local del harness mediante los `paths` de tsconfig, mientras que `typecheck:ci` resuelve las caras publicadas en npm `0.3.0-rc.4`; ambas deben quedar en verde. `scripts/verify-headless.mjs` arranca el perfil web real e imprime la salida exacta de `/mcp`. Publicación: `node scripts/release.mjs <x.y.z>` ejecuta la puerta completa, hace commit y etiqueta `v<x.y.z>` en local (nunca empuja).

Las imágenes del README se generan programáticamente con [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) (Pillow dibuja el hero, el diagrama SVG está escrito a mano): el hero escribe `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp`, la figura de estructura escribe `docs/assets/dsh-mcp-panel-flow-v5-{light,dark}.svg`, y se puede reejecutar sin riesgo. Desde el 2026-12-13 el hero es una captura real, [`docs/assets/dsh-mcp-panel-hero-real.png`](docs/assets/dsh-mcp-panel-hero-real.png) (DSH Web GUI 0.3.0-rc.1, 1440×900); desde el 2026-12-13 la animación de demostración es también una captura real de la UI, [`docs/assets/dsh-mcp-panel-demo-real.gif`](docs/assets/dsh-mcp-panel-demo-real.gif) (misma captura, 960×540, 10 fps, 25 fotogramas), y los antiguos hero webp de doble tema y el gif de demostración anterior se conservan como mockups ilustrativos.

Topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `deepseek`, `cordis`, `mcp`, `mcp-client`, `observability`, `panel`

## Familia y agradecimientos

Este proyecto forma parte de la familia de plugins de DeepSeek Harness de [PerryLink](https://github.com/PerryLink) (todos Apache-2.0). Si te resulta útil, **una estrella ayuda a que la siguiente persona lo encuentre** — no hay nada bloqueado tras ella.

- [@PerryLink](https://github.com/PerryLink) — creador y mantenedor.
- [@xiaoyuyu6420](https://github.com/xiaoyuyu6420) — diagnosticó las devDependencies del cliente que faltaban detrás de los fallos de build en checkout limpio (PR #5).
- [@feiler0](https://github.com/feiler0) — contribuyó la sonda de servidores MCP stdio (un handshake MCP initialize por stdin/stdout) (PR #7, fusionado como PR #15).

<details>
<summary>Expandir todos los plugins</summary>

| Plugin | Estado |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 RETIRADO — ver el README del repositorio |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** | 🧊 CONGELADO — ver el README del repo |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 CONGELADO — ver el README del repositorio |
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
| **[dsh-memento](https://github.com/PerryLink/dsh-memento)** | 🧊 CONGELADO — ver el README del repo |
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
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** | 🧊 CONGELADO — ver el README del repo |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 RETIRADO — ver el README del repositorio |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 RETIRADO — ver el README del repositorio |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## Licencia

[LICENSE](LICENSE) (Apache License 2.0) © 2026 dsh-mcp-panel contributors

<p align="center"><sub>Apache-2.0 · Plugin de la comunidad, no afiliado a DeepSeek.</sub></p>
