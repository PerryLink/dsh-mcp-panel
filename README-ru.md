<div align="center">

# dsh-mcp-panel

**Консоль управления MCP для DeepSeek Harness: статус в реальном времени, CRUD через Settings, OAuth и изолированный стенд проверки инструментов**

Текущая версия `v0.8.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · **Русский**

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="Реальный скриншот Plugins MCP со статусом серверов и списком инструментов" width="100%">
  <br><sub>Реальный DSH Web UI: живой статус серверов <strong>Plugins → MCP</strong>, список инструментов и очищенная цель</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="Изолированный стенд проверки инструментов MCP" width="100%">
      <br><sub>Изолированный стенд: JSON-запрос и очищенный ответ без загрязнения контекста чата</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="Диалог редактирования сервера со ссылкой на секрет" width="100%">
      <br><sub>Редактирование сервера при <code>writeEnabled: true</code> со ссылкой <code>${credential:MCP_TOKEN}</code></sub>
    </td>
  </tr>
</table>

## Проблема и назначение

Ручное редактирование `cordis.yml` для нескольких MCP-серверов чревато ошибками и утечкой секретов, не даёт живой диагностики и засоряет контекст модели при проверке инструментов. `dsh-mcp-panel` работает поверх официального `@deepseek-ai/dsh-mcp-manager` (с резервом на `@deepseek-ai/dsh-mcp-client`) и объединяет живой мониторинг, CRUD через Settings, OAuth, просмотр Resources только для чтения и изолированное тестирование инструментов в Web UI и команде `/mcp` при отключённой по умолчанию записи.

- **Нулевое раздувание контекста и честный статус**: Не регистрирует постоянных инструментов модели и не добавляет системных промптов; читает `ctx.mcpManager` и `mcp-manager/status` напрямую и честно помечает ненаблюдаемые поля как `unknown` / `—`.
- **Обратимая двухканальная запись**: Записи manager редактируются через официальный Settings с проверкой конфликта ревизий; устаревшие строки client используют добавляемые патчи с `backupCount` резервными копиями и откатом при ошибке проверки loader.
- **Изолированный запуск и обнаружение MCP Apps**: Тестирует инструменты через официальный конвейер `ctx.tools.execute()` без попадания вывода в контекст модели; с `0.8.0` поддерживается обнаружение MCP Apps (`SEP-1865` / `ui://`).

## Архитектура и поток данных

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="Двухканальная архитектура чтения и записи dsh-mcp-panel" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **Канал чтения и диагностики**: Сначала читает `ctx.mcpManager` (`config.servers`, записи плагинов и поток статусов), а при его отсутствии переходит на строки `dsh-mcp-client`; маскирует секреты перед выводом в **Plugins → MCP** и `/mcp`.
2. **Защищённый канал записи и OAuth**: По умолчанию отключён (`writeEnabled: false`); при включении выполняет CRUD в Settings, OAuth с `${credential:REF}` через службу `credentials` хоста и устаревшие патчи с preview-токеном и перепроверкой loader.
3. **Изолированное тестирование и ресурсы**: Выполняет пробные вызовы через `ctx.tools.execute()` и обнаруживает `@deepseek-ai/dsh-mcp-resources` для просмотра ресурсов только для чтения.

## Быстрый старт за 3 минуты

### 1. Установите плагин

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. Проверьте статус и протестируйте команды

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

Вы также можете открыть **Plugins → MCP** в DSH Web GUI для просмотра стадий подключения, счётчиков переподключений, каталога инструментов и рекомендаций по восстановлению.

## Команды и возможности

| Интерфейс | Тип | Назначение |
| :--- | :--- | :--- |
| `/mcp` | Команда | Однострочная сводка статуса в реальном времени по каждому MCP-серверу |
| `/mcp <server> tools` | Команда | Список видимых модели инструментов `mcp__*` и их описаний |
| `/mcp <server> health` | Команда | Подсказки по восстановлению на основе очищенных ошибок (ENOENT, таймаут, 401) |
| `/mcp <server> probe` | Команда | Фоновая проверка доступности (manager / streamable-http / stdio) |
| `/mcp <server> restart` | Команда | Перезапуск MCP-сервера под управлением manager |
| `/mcp <server> call <tool> [json]` | Команда | Изолированный вызов инструмента через официальный `ctx.tools.execute()` |
| `mcp_probe` | Инструмент | Опциональный инструмент фоновой проверки (`probeEnabled`) |
| **Plugins → MCP** / `mcpPanel` | Web UI / Remote | Карточки статуса, Settings CRUD, OAuth, Resources и стенд проверки инструментов |

## Конфигурация

Эти 7 основных ключей `Config` переопределяются в `cordis.patch.yml` (все 16 ключей описаны в [docs/configuration.md](docs/configuration.md)):

| Ключ | По умолчанию | Описание |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | Регистрировать инструмент фоновой проверки `mcp_probe` |
| `probeTimeoutMs` | `10000` | Таймаут одной проверки доступности в миллисекундах |
| `outputLanguage` | `en` | Язык вывода `/mcp` (`en` / `zh` / `es` / `pt` / `hi`) |
| `writeEnabled` | `false` | Главный выключатель записи (Settings CRUD, патчи, OAuth и сохранение секретов) |
| `allowUnattendedWrites` | `false` | Разрешать запись из Settings при отсутствии активного агента |
| `writeVerifyEnabled` | `true` | Перепроверять каждую запись по состоянию loader до подтверждения успеха |
| `backupCount` | `5` | Количество сохраняемых резервных копий `cordis.patch.yml` для устаревших патчей |

## Границы безопасности и проверка

- **Модель доверия и маскирование**: При активном агенте любая запись требует `ctx.approval.request` (`allowed-once`); учётные данные URL, заголовки, секреты в `args`, Bearer-токены и JWT маскируются до вывода. Подробнее см. [SECURITY.md](SECURITY.md) и [PRIVACY.md](PRIVACY.md).
- **Локальная проверка и экосистема**: Выполните `pnpm run check` для lint, сверки версий, проверки типов, модульных тестов и синхронизации 11 README. Совместимость — [docs/compatibility.md](docs/compatibility.md), семейство плагинов — [docs/family.md](docs/family.md). Лицензия [Apache-2.0](LICENSE).
