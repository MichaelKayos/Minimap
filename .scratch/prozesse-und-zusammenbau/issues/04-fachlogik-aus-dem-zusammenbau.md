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

- [ ] Eine Liste aller Dateien in `src/main/app/` mit Einordnung „Zusammenbau“ oder „Fachlogik → Ziel“ steht unter Comments.
  - Prüfung: standard · jede Datei des Ordners kommt vor · manual
- [ ] Entschieden ist, wo Logik liegt, die zwei Funktionen verbindet (eigene Funktion, Erweiterung der Ordnung oder bewusst in `app/` mit eigener Zone); die Entscheidung steht in `docs/architecture.md` oder einem ADR.
  - Prüfung: standard · Text vorhanden und mit Grund · manual
- [ ] Für jede verschobene Datei ist ein Folgeticket angelegt, klein genug für eine Session.
  - Prüfung: standard · Tickets verweisen auf dieses · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Die Liste ist neu geprüft: Die beiden `inbox-*.ts` liegen jetzt unter `src/main/ipc/plugins/inbox/`; ob dort Fachlogik liegen darf, gehört mit zur Frage.
