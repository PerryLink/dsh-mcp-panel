<div align="center">

# dsh-mcp-panel

**MCP-Verwaltungskonsole für DeepSeek Harness: Live-Status, Settings-basiertes Server-CRUD, OAuth-Aktionen und isolierte Tool-Testkonsole**

Aktuelle Version `v0.8.2` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · **Deutsch** · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="Echte Aufnahme von Plugins MCP mit Live-Status und Tool-Inventar" width="100%">
  <br><sub>Echte DSH Web UI: <strong>Plugins → MCP</strong> Live-Serverstatus, Tool-Inventar und bereinigtes Ziel</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="Isolierte MCP-Tool-Testbank mit JSON-Anfrage und Antwort" width="100%">
      <br><sub>Isolierte Testbank: JSON-Anfrage und bereinigte Antwort ohne Belastung des Chat-Kontexts</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="Server-Bearbeitungsdialog mit Credential-Referenz" width="100%">
      <br><sub>Server-Dialog unter <code>writeEnabled: true</code> mit <code>${credential:MCP_TOKEN}</code>-Referenz</sub>
    </td>
  </tr>
</table>

## Problem und Positionierung

Das manuelle Bearbeiten von `cordis.yml` für mehrere MCP-Server ist fehleranfällig, bietet keine Live-Diagnose und verschmutzt beim Testen von Tools den Modellkontext. `dsh-mcp-panel` baut auf dem offiziellen `@deepseek-ai/dsh-mcp-manager` (mit Fallback auf `@deepseek-ai/dsh-mcp-client`) auf und vereint Live-Status, Settings-gestütztes CRUD, OAuth, schreibgeschütztes Resources-Browsing und isolierte Tool-Tests in Web UI und `/mcp` – bei standardmäßig deaktiviertem Schreibzugriff.

- **Kein Kontext-Bloat & ehrlicher Status**: Registriert keine dauerhaften Modell-Tools und injiziert keine System-Prompts; liest `ctx.mcpManager` sowie `mcp-manager/status` live aus und kennzeichnet unbeobachtete Felder als `unknown` / `—`.
- **Reversible Zwei-Wege-Schreibvorgänge**: Manager-Einträge laufen über offizielle Settings mit Revisions-Konfliktprüfung; ältere Client-Zeilen nutzen anhängbare Patch-Fragmente mit `backupCount` Backups und automatischem Rollback bei fehlgeschlagener Loader-Prüfung.
- **Isolierte Tool-Tests & MCP-Apps-Erkennung**: Testet Tools über die offizielle `ctx.tools.execute()`-Pipeline ohne Kontamination des Modellkontexts; ab `0.8.0` inklusive Erkennung von MCP Apps (`SEP-1865` / `ui://`).

## Architektur und Datenfluss

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="dsh-mcp-panel Zwei-Kanal-Lese- und Schreibarchitektur" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **Lese- und Diagnosekanal**: Liest vorrangig `ctx.mcpManager` (`config.servers`, Plugin-Einträge, Live-Statusstream) und fällt ohne Manager auf `dsh-mcp-client`-Zeilen zurück; maskiert Geheimnisse vor der Anzeige in **Plugins → MCP** und `/mcp`.
2. **Geschützter Schreib- und OAuth-Kanal**: Standardmäßig deaktiviert (`writeEnabled: false`); nach Aktivierung laufen Settings-CRUD, OAuth-An-/Abmeldung mit `${credential:REF}` über den Host-Dienst `credentials` sowie Legacy-Patches mit Preview-Token und Loader-Revalidierung.
3. **Isolierter Test & Ressourcen**: Führt Testaufrufe über `ctx.tools.execute()` aus und erkennt `@deepseek-ai/dsh-mcp-resources` für schreibgeschütztes Ressourcen-Browsing.

## 3-Minuten-Schnellstart

### 1. Plugin installieren

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. Status prüfen und Tools testen

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

Alternativ öffnest du **Plugins → MCP** in der DSH Web GUI für Verbindungsphasen, Reconnect-Zähler, Tool-Katalog und Selbstheilungshinweise.

## Befehle und Funktionen

| Oberfläche | Typ | Beschreibung |
| :--- | :--- | :--- |
| `/mcp` | Befehl | Einzeilige Live-Statusübersicht pro MCP-Server |
| `/mcp <server> tools` | Befehl | Listet modell-sichtbare `mcp__*`-Toolnamen und Beschreibungen auf |
| `/mcp <server> health` | Befehl | Leitet Lösungshinweise aus maskierten Fehlern ab (ENOENT, Timeout, 401) |
| `/mcp <server> probe` | Befehl | Startet Hintergrund-Konnektivitätsprobe (manager / streamable-http / stdio) |
| `/mcp <server> restart` | Befehl | Startet einen vom Manager verwalteten MCP-Server neu |
| `/mcp <server> call <tool> [json]` | Befehl | Isolierter Tool-Test über die offizielle `ctx.tools.execute()`-Pipeline |
| `mcp_probe` | Tool | Optionales Hintergrund-Probe-Tool (gesteuert über `probeEnabled`) |
| **Plugins → MCP** / `mcpPanel` | Web UI / Remote | Statuskarten, Settings-CRUD, OAuth, Resources-Browser & Tool-Testkonsole |

## Konfiguration

Diese 7 gängigen `Config`-Schlüssel lassen sich in `cordis.patch.yml` überschreiben (alle 16 Schlüssel siehe [docs/configuration.md](docs/configuration.md)):

| Schlüssel | Standard | Beschreibung |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | Hintergrund-Konnektivitätstool `mcp_probe` registrieren |
| `probeTimeoutMs` | `10000` | Zeitlimit pro Konnektivitätsprobe in Millisekunden |
| `outputLanguage` | `en` | Ausgabesprache für `/mcp` (`en` / `zh` / `es` / `pt` / `hi`) |
| `writeEnabled` | `false` | Hauptschalter für Schreibzugriffe (Settings-CRUD, Legacy-Patches, OAuth, Zugangsdaten) |
| `allowUnattendedWrites` | `false` | Direkte Schreibvorgänge in Settings erlauben, wenn kein Agent aktiv ist |
| `writeVerifyEnabled` | `true` | Jede Änderung vor Erfolgsmeldung per Loader-Replay verifizieren |
| `backupCount` | `5` | Anzahl aufbewahrter `cordis.patch.yml`-Backups bei Legacy-Patches |

## Sicherheitsgrenzen und lokale Prüfung

- **Schreibvertrauen & Maskierung**: Bei aktivem Agenten erfordert jede Änderung `ctx.approval.request` (`allowed-once`); URL-Zugangsdaten, Header, `args`-Geheimnisse, Bearer-Token und JWTs werden vor Anzeige maskiert. Details in [SECURITY.md](SECURITY.md) und [PRIVACY.md](PRIVACY.md).
- **Lokale Verifikation & Ökosystem**: `pnpm run check` prüft Lint, Versionsabgleich, Typecheck, Unit-Tests und die 11-sprachige README-Synchronität. Siehe [docs/compatibility.md](docs/compatibility.md) und [docs/family.md](docs/family.md). Lizenziert unter [Apache-2.0](LICENSE).
