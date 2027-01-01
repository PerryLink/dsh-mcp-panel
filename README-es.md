<div align="center">

# dsh-mcp-panel

**Consola de gestión MCP para DeepSeek Harness: estado en tiempo real, CRUD mediante Settings, acciones OAuth y banco de pruebas aislado**

Versión actual `v0.8.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · **Español** · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="Captura real de Plugins MCP con estado en vivo e inventario de herramientas" width="100%">
  <br><sub>Captura real de DSH Web UI: estado en vivo de <strong>Plugins → MCP</strong>, inventario de herramientas y destino saneado</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="Banco de pruebas aislado de herramientas MCP" width="100%">
      <br><sub>Banco aislado de herramientas: solicitud JSON y respuesta saneada sin contaminar el contexto</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="Modal de edición de servidor con referencia de credencial" width="100%">
      <br><sub>Modal de edición con <code>writeEnabled: true</code> y referencia <code>${credential:MCP_TOKEN}</code></sub>
    </td>
  </tr>
</table>

## Problema y enfoque

Editar `cordis.yml` a mano para mantener varios servidores MCP provoca errores de formato y secretos expuestos, carece de diagnóstico en vivo y contamina el contexto del modelo al probar herramientas. `dsh-mcp-panel` se apoya en `@deepseek-ai/dsh-mcp-manager` (con respaldo para `@deepseek-ai/dsh-mcp-client`) y reúne diagnóstico, CRUD vía Settings, OAuth, exploración de Resources y pruebas aisladas en una sola interfaz Web y el comando `/mcp`, con escrituras desactivadas por defecto.

- **Sin inflar el contexto y estado honesto**: No registra herramientas permanentes ni inyecta prompts; lee `ctx.mcpManager` y `mcp-manager/status` en vivo y marca los campos no observados como `unknown` / `—`.
- **Escrituras reversibles en doble canal**: Las entradas del manager se editan mediante Settings oficiales con control de conflictos por revisión; las filas heredadas usan parches anexables con `backupCount` copias de seguridad y reversión automática si falla la verificación del loader.
- **Pruebas aisladas y detección de MCP Apps**: Ejecuta pruebas por la canalización oficial `ctx.tools.execute()` manteniendo los resultados solo en el panel; desde `0.8.0` detecta capacidades MCP Apps (`SEP-1865` / `ui://`).

## Arquitectura y flujo de datos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="Arquitectura de doble canal de lectura y escritura de dsh-mcp-panel" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **Canal de lectura y diagnóstico**: Lee primero `ctx.mcpManager` (`config.servers`, registros de plugins y flujo de estado en vivo) y recurre a filas heredadas `dsh-mcp-client` solo si no existe manager; redacta secretos antes de mostrarlos en **Plugins → MCP** y `/mcp`.
2. **Canal de escritura protegida y OAuth**: Desactivado por defecto (`writeEnabled: false`); al habilitarlo gestiona CRUD en Settings, inicio/cierre de sesión OAuth con `${credential:REF}` en `credentials` del host y parches heredados con token de vista previa y verificación del loader.
3. **Pruebas aisladas y recursos**: Prueba herramientas vía `ctx.tools.execute()` y descubre `@deepseek-ai/dsh-mcp-resources` para lectura de recursos sin inyectar nada al contexto del modelo.

## Inicio rápido en 3 minutos

### 1. Instalar el plugin

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. Verificar estado y probar comandos

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

También puedes abrir **Plugins → MCP** en la interfaz Web de DSH para inspeccionar fases de conexión, reconexiones, catálogo de herramientas y sugerencias de recuperación.

## Comandos y capacidades

| Superficie | Tipo | Descripción |
| :--- | :--- | :--- |
| `/mcp` | Comando | Resumen de estado en vivo de una línea por servidor MCP |
| `/mcp <server> tools` | Comando | Lista los nombres y descripciones de herramientas `mcp__*` visibles al modelo |
| `/mcp <server> health` | Comando | Sugerencias de recuperación derivadas de errores redactados (ENOENT, timeout, 401) |
| `/mcp <server> probe` | Comando | Sonda de conectividad en segundo plano (manager / streamable-http / stdio) |
| `/mcp <server> restart` | Comando | Reinicia un servidor MCP gestionado por el manager |
| `/mcp <server> call <tool> [json]` | Comando | Prueba aislada mediante la canalización oficial `ctx.tools.execute()` |
| `mcp_probe` | Herramienta | Herramienta opcional de sonda en segundo plano (`probeEnabled`) |
| **Plugins → MCP** / `mcpPanel` | Web UI / Remote | Tarjetas de estado, CRUD en Settings, OAuth, Resources y banco de pruebas |

## Configuración

Estas 7 claves frecuentes de `Config` pueden ajustarse en `cordis.patch.yml` (las 16 claves completas figuran en [docs/configuration.md](docs/configuration.md)):

| Clave | Valor por defecto | Descripción |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | Registrar la herramienta de sonda en segundo plano `mcp_probe` |
| `probeTimeoutMs` | `10000` | Tiempo máximo de espera por sonda en milisegundos |
| `outputLanguage` | `en` | Idioma de salida de `/mcp` (`en` / `zh` / `es` / `pt` / `hi`) |
| `writeEnabled` | `false` | Interruptor maestro de escritura para Settings, parches heredados, OAuth y credenciales |
| `allowUnattendedWrites` | `false` | Permitir escrituras desde Settings cuando no hay ningún agente en ejecución |
| `writeVerifyEnabled` | `true` | Verificar cada escritura contra la reproducción del loader antes de confirmar éxito |
| `backupCount` | `5` | Número de copias de respaldo de `cordis.patch.yml` retenidas para parches heredados |

## Seguridad y validación local

- **Confianza de escritura y ocultación**: Con un agente activo, toda escritura exige `ctx.approval.request` (`allowed-once`); credenciales en URL, cabeceras, secretos en `args`, tokens Bearer y JWT se redactan antes de mostrarse. Consulta [SECURITY.md](SECURITY.md) y [PRIVACY.md](PRIVACY.md).
- **Verificación local y ecosistema**: Ejecuta `pnpm run check` para lint, sincronización de versión, verificación de tipos, pruebas unitarias y sincronización de los 11 README. Consulta [docs/compatibility.md](docs/compatibility.md) y [docs/family.md](docs/family.md). Licencia [Apache-2.0](LICENSE).
