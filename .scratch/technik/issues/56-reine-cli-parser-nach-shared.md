# 56: Reine CLI-Parser nach `src/shared`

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

- [ ] Gleichheitstest: Der eigene Ausdruck liefert für alle Aufzeichnungen unter `samples/` und eine kleine Tabelle von Escape-Folgen dasselbe wie `stripVTControlCharacters` (der Test darf `node:util` importieren).
- [ ] `src/main/adapters/claude-cli/index.ts` importiert `node:util` nicht mehr.
- [ ] Die verschobenen Parser haben ihre Tests neben sich unter `src/shared`.
- [ ] `npm run check` grün.

## Comments
