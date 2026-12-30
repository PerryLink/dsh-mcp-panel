# dsh-mcp-panel

[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-mcp-panel?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel?ref=badge)

**Gestiona el CRUD de servidores MCP, OAuth, diagnósticos de salud y pruebas aisladas de herramientas desde una sola página de Plugins — estado honesto, escrituras reversibles.**
*把 MCP 服务器的增删改和工具试用收进一个设置页——状态诚实、写入可逆。*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verificado `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Plugin comunitario, sin afiliación con DeepSeek · [简体中文](README.md) | [English](README-en.md) | Español | [Português](README-pt.md) | [हिन्दी](README-hi.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Descargas acumuladas en npm: **53,336** (2026-08-14 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-14:2026-12-21/dsh-mcp-panel); conteo bruto de npm incl. CI/espejos/bots)
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile web add dsh-mcp-panel
```

![Real screenshot of dsh-mcp-panel in DSH Web GUI Plugins -> MCP showing manager-owned c2-demo connected with 2 tools and read-only details](docs/assets/dsh-mcp-panel-hero-real.png)

## Descripción general

Los paquetes oficiales `@deepseek-ai/dsh-mcp-manager` (perfiles estándar 0.3) y `@deepseek-ai/dsh-mcp-client` (filas independientes) siguen siendo la única capa puente de MCP. `dsh-mcp-panel` se sitúa limpiamente encima como consola de operador y superficie de comandos `/mcp`: lee estado en vivo de `ctx.mcpManager` y `mcp-manager/status`, edita `config.servers` a través de Settings oficial, activa flujos OAuth, navega Resources de solo lectura y prueba herramientas mediante el pipeline oficial `ctx.tools.execute()`; desde `0.8.0`, también detecta capacidades MCP Apps (`SEP-1865` / `ui://`).

![Real UI animation of dsh-mcp-panel in DSH Web GUI expanding the manager-owned server card and displaying its 2 tools](docs/assets/dsh-mcp-panel-demo-real.gif)

> **Nota:** Ambas rutas de escritura (Settings del manager y parches heredados de fila de cliente) están desactivadas por defecto (`writeEnabled: false`); la observabilidad de solo lectura, el diagnóstico y la copia de fragmentos heredados funcionan de inmediato.

## Inicio rápido

```sh
# 1. Instalar (elige una opción)
dsh plugin --profile web add dsh-mcp-panel
# o canal git: dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
# o tarball local: dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz

# 2. Verificar que la fila del perfil está montada
dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
# Windows PowerShell
dsh --profile web --dump-config | Select-String 'id: mcp-panel'
```

Abre **Plugins → MCP**, o ejecuta `/mcp`:

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything restart
/mcp everything call echo '{"message": "hi"}'
```

> **Consejo:** También puedes explorar e instalar desde DSH Desktop Market añadiendo la fuente de catálogo `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json`. Desinstala con `dsh plugin --profile web remove dsh-mcp-panel`.

### Permisos, red y costo de un vistazo

| Elemento | Detalles |
|---|---|
| **Permisos locales** | `network:outbound`, `native-code:none`; opera solo sobre `ctx.mcpManager` / Settings oficiales o fragmentos heredados solo de anexado (escrituras desactivadas por defecto) |
| **Modelo y contexto** | No registra herramientas persistentes de modelo ni bloques de system prompt; Resources y resultados de prueba se quedan en la UI y nunca entran en el contexto del modelo |
| **Llamadas externas y costo** | `Free`; se comunica solo con servidores MCP configurados por el usuario y endpoints oficiales de OAuth/manager, cero telemetría |
| **Desinstalar** | `dsh plugin --profile web remove dsh-mcp-panel` |

## Capacidades principales

- **Estado en vivo y diagnósticos de salud**: Muestra transporte, destino, número de herramientas, fase de conexión, conteo de reconexiones e historial acotado por servidor; `/mcp <server> health` genera pistas accionables para ENOENT, ECONNREFUSED, timeouts, 401/403/404, DNS y límites de tasa.
- **CRUD nativo del Manager y respaldo heredado**: Edita `config.servers` mediante Settings oficial con OAuth, ajustes de arranque/cierre/reconexión, tokens de vista previa y comprobaciones de conflicto de revisión; las filas heredadas `dsh-mcp-client` admiten copia de fragmentos o escrituras reversibles solo de anexado con respaldo automático y reverificación del loader.
- **OAuth y referencias de credenciales**: Inicia, cancela o cierra sesión en flujos OAuth del manager; los campos env/header admiten `${credential:REF}` almacenados mediante el servicio de credenciales del host con vistas previas redactadas.
- **Consola de prueba de herramientas consciente del esquema**: Invoca herramientas `mcp__*` vía `ctx.tools.execute()` (respetando permisos y cadenas de aprobación del host) con inspección de esquema, cargas de ejemplo e indicadores de costo de contexto.
- **Catálogo recomendado e importación/exportación**: Incluye un catálogo curado de servidores MCP (`catalogEntries` sobrescribible) más `exportConfigs()`, `importPreview()` e `importManagerPreview()`.

## Cómo funciona

![dsh-mcp-panel architecture diagram showing read path from loader, tool registry, and live manager status to /mcp and UI, plus gated Settings and legacy patch write paths with backup and loader verification](docs/assets/dsh-mcp-panel-flow-v5-light.svg)

La precedencia de fuentes de datos siempre prefiere `ctx.mcpManager` (`config.servers`, servidores registrados por plugins y flujo en vivo `mcp-manager/status`) y cae a filas independientes `@deepseek-ai/dsh-mcp-client` solo cuando no hay manager presente. Los estados vacíos distinguen «sin servidores configurados» de «manager presente pero API ilegible».

| Tarea | `cordis.yml` manual | Consola `dsh-mcp-panel` |
|---|---|---|
| Añadir / editar servidor | Editar indentación YAML a mano | Formulario respaldado por Settings para filas del manager (preserva secretos intactos); fragmentos copiables o reversibles para filas heredadas |
| Diagnosticar fallos | Buscar manualmente en logs | Insignias de estado en vivo, motivos de espera/fallo, conteos de reconexión y pistas de `/mcp <server> health` |
| Probar una herramienta | Gastar contexto del modelo | Consola de prueba aislada sobre `ctx.tools.execute()` sin contaminar el contexto del modelo |
| Recuperar errores | Restaurar archivo manualmente | Comprobaciones de revisión en Settings para filas del manager; copias con marca de tiempo `backupCount` y reversión automática en filas heredadas |

## Comandos, herramientas e interfaz

### Inventario de superficies

| Superficie | Tipo | Descripción |
|---|---|---|
| `/mcp` | Comando | Estado en una línea por servidor; legible por el modelo y reconstruible desde logs de sesión |
| `/mcp <server> tools` | Comando | Nombres y descripciones de herramientas `mcp__*` visibles para el modelo |
| `/mcp <server> health` | Comando | Pistas de autorreparación derivadas de texto de error redactado |
| `/mcp <server> disable` / `enable` | Comando | Deshabilita o vuelve a habilitar una fila de servidor |
| `/mcp <server> restart` | Comando | Reinicia un servidor administrado por el manager |
| `/mcp <server> probe` | Comando | Sonda de conectividad en segundo plano (manager / streamable-http / stdio) |
| `/mcp <server> call <tool> [json]` | Comando | Llamada de prueba a través del pipeline oficial de herramientas |
| `mcp_probe` | Herramienta | Sonda de conectividad en segundo plano opcional (`probeEnabled`) |
| **Plugins → MCP** | Web UI | Tarjetas de estado, CRUD, OAuth, sonda/reinicio en lote, navegador Resources y consola de prueba |
| `mcpPanel` | Typert Remote | Instantánea, vista previa y aplicación de manager/parches, OAuth y acciones de credenciales |

### Salida de ejemplo

Al ejecutar `/mcp github tools`:

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

Rama de error de servidor desconocido `/mcp nope tools`:

```text
Unknown MCP server "nope" (configured: github)
```

## Configuración

Todos los parámetros son campos `Config` de Schemastery configurables en `cordis.patch.yml`. A continuación se muestran las 7 claves más comunes; consulta [docs/configuration.md](docs/configuration.md) para las **16 claves** y un ejemplo completo de parche.

| Clave | Predeterminado | Significado |
|---|---|---|
| `probeEnabled` | `true` | Registra la herramienta de sonda en segundo plano `mcp_probe` (resultados solo en panel) |
| `probeTimeoutMs` | `10000` | Tiempo de espera por sonda en ms |
| `outputLanguage` | `en` | Idioma de salida de `/mcp`: `en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | Interruptor maestro de escritura requerido para ediciones Settings, parches heredados, inicio/cierre OAuth y guardado de credenciales |
| `allowUnattendedWrites` | `false` | Permite escrituras desde la página Settings sin agente en ejecución (`true` confía en código de la misma página) |
| `writeVerifyEnabled` | `true` | Reverifica cada escritura contra el estado recargado del loader antes de informar éxito |
| `backupCount` | `5` | Número de copias de seguridad de `cordis.patch.yml` conservadas por escritura |

## Límites de seguridad, permisos y limitaciones

- **Caso ideal**: Operadores que desean observabilidad centralizada de salud MCP, CRUD seguro respaldado por Settings, controles OAuth y pruebas aisladas de herramientas dentro de DSH Web GUI y `/mcp`.
- **No objetivos**: No reemplaza los transportes o protocolos oficiales de MCP client/manager, no envuelve el registro de herramientas ni elude aprobaciones del host, y nunca expone secretos en texto plano.
- **Modelo de confianza de escritura**: `writeEnabled` es `false` por defecto; cuando hay un agente activo, las escrituras exigen `ctx.approval.request` (solo `allowed-once`). Los tokens de vista previa vinculan vista previa y aplicación, pero no prueban consentimiento humano.
- **Redacción y privacidad**: Credenciales en query URL, contraseñas en userinfo, valores de cabeceras, tokens Bearer y JWT se redactan antes de renderizar; las instantáneas muestran solo claves, referencias de credenciales o `***`. Consulta [PRIVACY.md](PRIVACY.md) y [SECURITY.md](SECURITY.md).
- **Limitaciones conocidas**: Las plantillas de prompts MCP y suscripciones de recursos esperan soporte del puente upstream; códigos de salida y colas stderr se muestran como *awaiting upstream* hasta exponerse; las filas propiedad del manager o registradas por plugins siguen siendo de solo lectura; las escrituras heredadas dirigidas a filas fuera del parche de perfil se revierten automáticamente e informan fallo.

## Compatibilidad

| Dimensión | Estado |
|---|---|
| **Host** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (verificado en `v0.4.0-rc.1`; conserva respaldo independiente 0.2; consulta [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `>=24.9.0 <25 || >=26.13.1` (línea de runtime del host `^24.22.3 \|\| >=26.13.1`) |
| **Plataforma** | Web GUI (Host + navegador); la UI cubre 8 idiomas de host y `/mcp` admite 5 idiomas de salida |
| **Modelos** | Cualquiera (las vistas del panel nunca entran en el contexto del modelo; solo la salida de `/mcp` es visible para el modelo) |

## Extensiones y uso avanzado

- **Resources y Prompts**: Detecta `@deepseek-ai/dsh-mcp-resources` (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`) para ofrecer navegación de recursos de solo lectura por servidor sin entrar en el contexto del modelo. Prompts y suscripciones esperan soporte upstream.
- **Interoperabilidad con Trust Suite**: Funciona opcionalmente junto a [dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules), [dsh-auto-review](https://github.com/PerryLink/dsh-auto-review), [dsh-audit-log](https://github.com/PerryLink/dsh-audit-log) y [dsh-review-inbox](https://github.com/PerryLink/dsh-review-inbox) sin dependencias rígidas; todas las llamadas a herramientas MCP pasan por la cadena de aprobación del host.

## Preguntas frecuentes (FAQ)

1. **¿El estado de conexión es en vivo y qué se muestra cuando no se observa?**
   En perfiles estándar 0.3, el estado fluye en vivo desde `ctx.mcpManager` y `mcp-manager/status`. Los campos no observados muestran honestamente `unknown` / `—` (`statusSource: 'derived'`) en lugar de adivinar.
2. **¿Puede la consola corromper mi `cordis.patch.yml`?**
   Las entradas del manager escriben mediante Settings oficial `config.servers` con comprobaciones de conflicto de revisión; las filas heredadas solo anexan, conservan `backupCount` copias y revierten automáticamente si falla la verificación del loader.
3. **¿Los resultados de pruebas o secretos se filtran al contexto del modelo?**
   No. Las vistas del panel, la navegación de Resources y las salidas de prueba nunca entran en el contexto del modelo; las credenciales se envían solo al servicio de credenciales del host y se redactan en todas partes.
4. **¿Reemplaza o interfiere con el `mcp-client` oficial?**
   No. Los transportes, la sincronización de herramientas y los protocolos OAuth permanecen íntegramente en el manager/client oficial.

## Ecosistema e interoperabilidad

- Distribución y guías: [Espejo Gitee](https://gitee.com/perrylink/dsh-mcp-panel) · [dshfind](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel) · [DSH Market](https://dsh.market/) · [Guía de plugins](https://perrylink.github.io/dsh-plugin-guide/)
- Catálogo completo de los 99 plugins de PerryLink: [Familia de plugins](docs/family.md).
- Créditos: [@PerryLink](https://github.com/PerryLink) (creador y mantenedor), [@xiaoyuyu6420](https://github.com/xiaoyuyu6420) (PR #5 diagnósticos de build de cliente), [@feiler0](https://github.com/feiler0) (PR #7/#15 sonda MCP stdio).

## Desarrollo y licencia

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run check:readmes && pnpm pack
```

- Prueba smoke en perfil Web real: `DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs`
- Compuerta local de lanzamiento: `node scripts/release.mjs <x.y.z>`

<!-- automd:footer -->
Consulta [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md) y [CHANGELOG](CHANGELOG.md). Licenciado bajo [Apache-2.0](LICENSE).
<!-- /automd:footer -->
