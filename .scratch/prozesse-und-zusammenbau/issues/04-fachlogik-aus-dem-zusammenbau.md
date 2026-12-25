---
stage: verify
---

# 04: Fachlogik aus `src/main/app/` an ihren Ort

**What to build:** Für jede Datei in `src/main/app/`, die mehr als zusammensteckt, entscheiden, wohin sie gehört, und die Regel festhalten, die das künftig prüft.

**Type:** grilling

**Status:** needs-triage

## Befund

- `src/main/app/` ist laut `docs/architecture.md` (Tabelle „Hauptprozess“) und [ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md) der Zusammenbau. Darin liegt aber Fachlogik:
  - `src/main/app/aggregate-sessions.ts:82` (`aggregateSessionProviders`, 203 Zeilen, 32 Zeilen mit `if`, `for` oder `case`)
  - `src/main/app/workflow-session-delivery.ts`, `workflow-session-consent.ts`, `workflow-prompt.ts`
  - `src/main/app/direct-aliases.ts`
  - `src/main/app/session-migration.ts:3-4` mit `node:fs/promises` und dem Adapter `../adapters/sqlite/profile`
- Die Zone `app` darf alles, auch `node:fs` und Adapter (`eslint.config.js:72`, `:126`; `.fallowrc.main.jsonc:84`). Logik dort hat also keine Grenze, und ihre Tests liegen im Spiegel des Zusammenbaus.
- Vermutlicher Grund: Die Ordnung der Funktionen in `.fallowrc.main.jsonc:86-128` erlaubt manche Verbindung zweier Funktionen in keiner von beiden. Das ist die eigentliche Frage.
- PR #49 hat `inbox-resume.ts` und `inbox-autopilot.ts` nach `src/main/ipc/plugins/inbox/` (`resume.ts`, `autopilot.ts`) verschoben, also in die Zone `assembly` (`.fallowrc.main.jsonc:84`), nicht in eine Funktion. `src/main/app/inbox-stdio.ts` bleibt.

## Abnahmekriterien

- [x] Eine Liste aller Dateien in `src/main/app/` mit Einordnung „Zusammenbau“ oder „Fachlogik → Ziel“ steht unter Comments.
  - Prüfung: standard · jede Datei des Ordners kommt vor · manual
  - Beleg: befehl · Abgleich mit `src/main/app/`: alle 92 Dateien stehen in der Liste · 2ab513aa3
- [x] Entschieden ist, wo Logik liegt, die zwei Funktionen verbindet (eigene Funktion, Erweiterung der Ordnung oder bewusst in `app/` mit eigener Zone); die Entscheidung steht in `docs/architecture.md` oder einem ADR.
  - Prüfung: standard · Text vorhanden und mit Grund · manual
  - Beleg: manuell · `docs/architecture.md`, „Logik zwischen zwei Funktionen“ · 2ab513aa3
- [x] Für jede verschobene Datei ist ein Folgeticket angelegt, klein genug für eine Session.
  - Prüfung: standard · Tickets verweisen auf dieses · manual
  - Beleg: manuell · Tickets 16 bis 27, jedes verweist auf dieses · 2ab513aa3

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Die Liste ist neu geprüft: Die beiden `inbox-*.ts` liegen jetzt unter `src/main/ipc/plugins/inbox/`; ob dort Fachlogik liegen darf, gehört mit zur Frage.
- 2026-12-24: Entschieden mit dem Nutzer: Fachlogik zieht in die passende Funktion. Geprüfte Wege:
  1. In die passende Funktion; verbindet Logik zwei Funktionen, liegt sie in der oberen, und wenn keine die andere nutzen darf, in einer eigenen Funktion über beiden mit eingetragener Richtung. **Gewählt:** Die Ordnung bleibt ohne Kreis, und jede Logik bekommt eine geprüfte Grenze.
  2. Die Ordnung lockern, etwa `workflows` darf `sessions`. Verworfen: Dann kennt eine Funktion beide Seiten, die heute bewusst getrennt sind.
  3. Eine eigene Zone im Zusammenbau. Verworfen: Sie dürfte weiter alles, also prüft sie nichts.

  Die Regel steht in `docs/architecture.md` („Logik zwischen zwei Funktionen“). Der Haupt-Teil einer Erweiterung unter `src/main/ipc/plugins/` ist ebenfalls Zusammenbau; `inbox/resume.ts` und `inbox/autopilot.ts` geben ihre Entscheidungen ab (Ticket 26). Verschoben ist in diesem Pull Request noch nichts.
- 2026-12-24: Einordnung aller 92 Dateien aus `src/main/app/` (mit `phases/`), nach Importen, Verzweigungen und Durchsicht der Mischfälle.

  **Fachlogik, zieht ganz um (26)**

  | Datei | Ziel | Ticket |
  | --- | --- | --- |
  | `aggregate-sessions`, `direct-aliases`, `session-parts`, `background-instance` | `providers` | 16 |
  | `account-ids`, `account-sessions`, `account-watchers`, `account-instances` | `providers` | 17 |
  | `session-migration`, `quota-turns` | `sessions` | 18 |
  | `workflow-session-delivery`, `workflow-session-consent`, `workflow-prompt`, `workflow-native-delivery`, `workflow-interactive`, `workflow-account`, `workflow-agents` | neue Funktion `workflow-delivery` | 19 |
  | `autopilot-command`, `autopilot-report`, `autopilot-status` | `autopilot` | 20 |
  | `ticket-claims` | `autopilot` | 21 |
  | `quit-flow`, `quit-drain`, `window-lifecycle` | `quit` | 22 |
  | `pr-removal` | `pull-requests` | 23 |
  | `sandbox-windows` | `sandbox` | 24 |

  **Gemischt, die Entscheidung zieht um, das Zusammenstecken bleibt (10)**

  | Datei | Was umzieht | Ticket |
  | --- | --- | --- |
  | `workflow-actors` | Belegung und Rechte → `workflow-delivery` | 19 |
  | `autopilot-check` | `checkStart` → `autopilot` | 20 |
  | `autopilot-project` | `trustedProject` → `autopilot` | 20 |
  | `autopilot-account` | `startNeed` → `autopilot` | 20 |
  | `autopilot-parts` | Sicht der Sessions, Belegen des Ordners → `autopilot` | 21 |
  | `native-lifecycle` | Rückfragen beim Schließen → `quit`, Belegung → `sessions` | 22 |
  | `wire-reviews` | Konto und Fassung → `independent-review` | 23 |
  | `sandbox-deletion-parts` | laufende Arbeit → `sandbox` | 24 |
  | `sandbox-removal-parts` | Fenster fragen und wieder öffnen → `sandbox` | 24 |
  | `access-parts` | vorab erteilte Zugriffe → `agent-api` | 25 |

  **Zusammenbau: eigene Einstiege und Hüllen (10):** `app-entry`, `autopilot-cache`, `autopilot-cli`, `headless`, `inbox-stdio`, `mcp-server-mode`, `minimap-cli`, `qualify-session-storage`, `remote-host`, `test-remote-control`.

  **Zusammenbau: Verdrahtung (46):** `account-parts`, `agent-api-host-parts`, `agent-api-parts`, `agent-api-wiring`, `agent-door-parts`, `app-parts`, `call-host-parts`, `call-settings`, `claude-host-parts`, `compose`, `contribution-parts`, `cost-parts`, `event-sources`, `explorer-parts`, `extension-host-parts`, `extension-tools-http`, `guest-parts`, `host-parts`, `lifecycle`, `mcp-endpoint-parts`, `native-host-parts`, `offered`, `ollama-host-parts`, `prompt-parts`, `provider-registry`, `quit-parts`, `ready-parts`, `request-routes`, `route-resources`, `sandbox-parts`, `sandbox-quit-parts`, `sandbox-wiring`, `scheme-parts`, `session-servers`, `session-wiring`, `start-failure`, `studio-parts`, `tray-parts`, `unattended-start-parts`, `work-context-parts`, `phases/base`, `phases/late-parts`, `phases/providers`, `phases/surface`, `phases/windows`, `phases/work`.
- 2026-12-24: In die Prüfspalte. Stand 2ab513aa3, CI-Lauf https://github.com/MichaelKayos/Minimap/actions/runs/51629476979 grün; auch die Plattform-Tests unter macOS und Windows. Auf Wunsch des Nutzers über die CI geprüft: `check:push` und die E2E liefen lokal nicht.
