<div align="center">

# dsh-mcp-panel

**Console de gestion MCP pour DeepSeek Harness : statut en direct, CRUD via Settings, actions OAuth et banc d'essai isolé**

Version actuelle `v0.8.2` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · **Français** · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="Capture réelle de Plugins MCP avec statut en direct et inventaire d'outils" width="100%">
  <br><sub>Capture réelle de DSH Web UI : statut en direct <strong>Plugins → MCP</strong>, inventaire d'outils et cible anonymisée</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="Banc d'essai isolé d'outils MCP" width="100%">
      <br><sub>Banc d'essai isolé : requête JSON et réponse nettoyée sans polluer le contexte de conversation</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="Fenêtre d'édition de serveur avec référence de secret" width="100%">
      <br><sub>Édition de serveur sous <code>writeEnabled: true</code> avec référence <code>${credential:MCP_TOKEN}</code></sub>
    </td>
  </tr>
</table>

## Problème et positionnement

Modifier manuellement `cordis.yml` pour gérer plusieurs serveurs MCP expose à des erreurs de syntaxe et de secrets, n'offre aucun diagnostic en direct et pollue le contexte du modèle lors des tests d'outils. `dsh-mcp-panel` s'appuie sur `@deepseek-ai/dsh-mcp-manager` (avec repli sur `@deepseek-ai/dsh-mcp-client`) pour regrouper diagnostic en direct, CRUD via Settings, OAuth, exploration en lecture seule des Resources et essais d'outils isolés dans l'interface Web et la commande `/mcp`, avec écriture désactivée par défaut.

- **Zéro gonflement du contexte et statut honnête** : N'enregistre aucun outil modèle permanent et n'injecte aucun prompt ; lit `ctx.mcpManager` et `mcp-manager/status` en direct et affiche `unknown` / `—` pour les champs non observés.
- **Écriture réversible à double voie** : Les entrées manager passent par Settings avec détection de conflit de révision ; les lignes héritées utilisent des patchs additifs avec `backupCount` sauvegardes et retour arrière automatique si la vérification du loader échoue.
- **Essais isolés et détection MCP Apps** : Teste les outils via le pipeline officiel `ctx.tools.execute()` sans injecter le résultat dans le contexte du modèle ; depuis `0.8.0`, détecte les capacités MCP Apps (`SEP-1865` / `ui://`).

## Architecture et flux de données

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="Architecture double canal lecture et écriture de dsh-mcp-panel" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **Canal lecture et diagnostic** : Lit d'abord `ctx.mcpManager` (`config.servers`, entrées de plugins et flux d'état) puis bascule sur les lignes `dsh-mcp-client` en l'absence de manager ; masque les secrets avant affichage dans **Plugins → MCP** et `/mcp`.
2. **Canal écriture protégée et OAuth** : Désactivé par défaut (`writeEnabled: false`) ; une fois activé, gère CRUD Settings, OAuth avec `${credential:REF}` via le service officiel `credentials`, et patchs hérités avec jeton d'aperçu et revérification du loader.
3. **Essais isolés et ressources** : Exécute les appels de test via `ctx.tools.execute()` et sonde `@deepseek-ai/dsh-mcp-resources` pour parcourir les ressources en lecture seule.

## Démarrage rapide en 3 minutes

### 1. Installer le plugin

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. Vérifier le statut et tester les commandes

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

Ouvrez aussi **Plugins → MCP** dans l'interface Web DSH pour suivre les phases de connexion, reconnexions, outils et pistes d'auto-réparation.

## Commandes et capacités

| Surface | Type | Description |
| :--- | :--- | :--- |
| `/mcp` | Commande | Résumé d'état en direct sur une ligne par serveur MCP |
| `/mcp <server> tools` | Commande | Liste les outils `mcp__*` visibles par le modèle et leurs descriptions |
| `/mcp <server> health` | Commande | Conseils de résolution dérivés des erreurs masquées (ENOENT, timeout, 401) |
| `/mcp <server> probe` | Commande | Sonde de connectivité en arrière-plan (manager / streamable-http / stdio) |
| `/mcp <server> restart` | Commande | Redémarre un serveur MCP géré par le manager |
| `/mcp <server> call <tool> [json]` | Commande | Essai isolé d'un outil via le pipeline officiel `ctx.tools.execute()` |
| `mcp_probe` | Outil | Outil optionnel de sonde en arrière-plan (`probeEnabled`) |
| **Plugins → MCP** / `mcpPanel` | Web UI / Remote | Cartes d'état, CRUD Settings, OAuth, Resources et banc d'essai |

## Configuration

Ces 7 clés courantes de `Config` se surchargent dans `cordis.patch.yml` (les 16 clés complètes sont dans [docs/configuration.md](docs/configuration.md)) :

| Clé | Défaut | Description |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | Enregistrer l'outil de sonde en arrière-plan `mcp_probe` |
| `probeTimeoutMs` | `10000` | Délai maximal d'une sonde en millisecondes |
| `outputLanguage` | `en` | Langue de sortie de `/mcp` (`en` / `zh` / `es` / `pt` / `hi`) |
| `writeEnabled` | `false` | Interrupteur général d'écriture (Settings, patchs hérités, OAuth et identifiants) |
| `allowUnattendedWrites` | `false` | Autoriser l'écriture depuis Settings lorsqu'aucun agent ne tourne |
| `writeVerifyEnabled` | `true` | Revérifier chaque écriture par relecture du loader avant de confirmer |
| `backupCount` | `5` | Nombre de sauvegardes horodatées de `cordis.patch.yml` pour les patchs hérités |

## Sécurité et validation locale

- **Modèle de confiance et masquage** : Lorsqu'un agent est actif, toute écriture passe par `ctx.approval.request` (`allowed-once`) ; identifiants d'URL, en-têtes, secrets d'`args`, jetons Bearer et JWT sont masqués avant affichage. Voir [SECURITY.md](SECURITY.md) et [PRIVACY.md](PRIVACY.md).
- **Vérification locale et écosystème** : Lancez `pnpm run check` pour lint, synchronisation de version, typecheck, tests unitaires et cohérence des 11 README. Voir [docs/compatibility.md](docs/compatibility.md) et [docs/family.md](docs/family.md). Licence [Apache-2.0](LICENSE).
