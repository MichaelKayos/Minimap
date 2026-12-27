---
stage: verify
---

# 24: Reine CLI-Parser nach `src/shared`

**Früher:** `technik/56`

**What to build:** Die Parser für die Ausgabe von `claude` und der reine Teil der Aktivitätserkennung ziehen nach `src/shared`. `stripVTControlCharacters` aus `node:util` wird durch einen eigenen regulären Ausdruck ersetzt, der dasselbe liefert.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D4. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Aus `src/main/adapters/claude-cli/index.ts` (:82-157, :172) nach `src/shared/claude-cli.ts`: `parseAgents`, `isAgentList`, `isAttachHelp`, `newSessionArguments`, `backgroundedAttachId`, `announcedCopy`, `backgroundFailure`.
- Aus `src/main/sessions/activity.ts:103-153`: `track` und `visibleState` (rein) nach `src/shared/sessions/`.
- Ein gemeinsamer Ausdruck für VT-Steuerzeichen in `src/shared`, benutzt an `claude-cli/index.ts:147,173,194`.

## Dateien

- `src/main/adapters/claude-cli/index.ts` (+ Test)
- `src/main/sessions/activity.ts` (+ Test)
- neue Module unter `src/shared`

## Risiken

- Die Tests lesen echte Aufzeichnungen aus `adapters/claude-cli/samples/`; die Pfade dorthin bleiben gültig oder die Aufzeichnungen ziehen mit.

## Abnahmekriterien

- [x] Gleichheitstest: Der eigene Ausdruck liefert für alle Aufzeichnungen unter `samples/` und eine kleine Tabelle von Escape-Folgen dasselbe wie `stripVTControlCharacters` (der Test darf `node:util` importieren).
- [x] `src/main/adapters/claude-cli/index.ts` importiert `node:util` nicht mehr.
- [x] Die verschobenen Parser haben ihre Tests neben sich unter `src/shared`.
- [x] `npm run check` grün.

## Comments

- Umgesetzt. `npm run check` grün (3743 Tests), fallow: 0 tote Exporte.
- `src/shared/claude-cli.ts`: `parseAgents`, `isAgentList`, `isAttachHelp`, `newSessionArguments`, `backgroundedAttachId` (mit `withoutOsc`), `announcedCopy`, `backgroundFailure`, dazu `attachIdFrom`, das zwei davon brauchen. `checkedAttachId`, `commandNames`, `bypassDisclaimerArguments`, `claudeCli`, `attachCommand` und `runInBackground` bleiben im Adapter.
- Abweichung: `src/shared` darf `src/main/ports` nicht importieren. Darum stehen die Typen `SessionId`, `AttachId`, `ShellResult`, `ListedAgent` und `StartInput` jetzt in `src/shared/claude-cli.ts`; `ports/claude-cli.ts` reicht sie weiter (außer `SessionId`, das außerhalb von shared niemand braucht; fallow meldete den Re-Export sonst als ungenutzt). Die übrigen Importe bleiben gültig.
- `src/shared/sessions/listed-activity.ts`: `track`, `visibleState`, `locationOf`, `FREE_AFTER_MS` und die Typen `Activity`, `ListedDetails`, `TrackedActivity` aus `sessions/activity.ts`. Neuer Test daneben ruft `track` und `visibleState` direkt auf; `sessions/activity.test.ts` prüft sie weiter über die Abfrage.
- `src/shared/vt-control.ts`: `stripVTControlCharacters` mit dem Ausdruck, den Node 24.22 (in Electron 45) und Node 26 benutzen (beide aus dem Binärprogramm gelesen, gleich). Benutzt in `shared/claude-cli.ts` (vorher `index.ts:147,173`) und in `runInBackground` (`index.ts:194`).
- Gleichheitstest steht in `src/main/adapters/claude-cli/claude-cli.test.ts`, nicht unter `src/shared`: Die Lint-Grenze verbietet Node-Module auch in Tests unter `src/shared`. Die Aufzeichnungen enthalten selbst keine Escape-Folgen; die Tabelle mit 18 Folgen (CSI, 8-Bit-CSI, OSC mit BEL, `ESC \` und ST, Links, offene OSC, einzelnes ESC) deckt sie ab.
- Die Aufzeichnungen ziehen mit: `src/main/adapters/claude-cli/samples/` → `src/shared/fixtures/claude-cli/` (`git mv`). Die Tests unter shared lesen sie per `import.meta.glob(…, { query: '?raw' })`, wie `shared/canvas/fixture.testutil.ts`. Außerhalb der Liste angepasst: `.gitattributes` (`-text` für den neuen Ordner), `tests/fake-claude/claude.cjs` (Pfad der Aufzeichnungen; auch die zweite E2E-Stufe nutzt ihn), `tests/fake-claude/claude.test.ts`, `src/main/claude-check.ts`, `src/main/new-session.ts` (Importe).
- Nicht im Umfang: `src/main/new-session.ts` importiert `stripVTControlCharacters` weiter aus `node:util`.
- Nicht geprüft: E2E (die zweite Stufe startet das nachgebaute `claude` mit dem neuen Pfad der Aufzeichnungen) läuft beim Koordinator.
