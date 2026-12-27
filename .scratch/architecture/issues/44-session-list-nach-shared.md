---
stage: verify
---
# 44: `session-list` nach `src/shared`

**Früher:** `technik/78`

**What to build:** Die Zuordnung der Sessions zu einer Umgebung wird rein und zieht nach `src/shared`. Dafür werden der Zwischenspeicher mit seiner Zeitmessung und der Abgleich „gestartet von“ herausgelöst.

**Type:** task

**Blocked by:** 22, 23

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `cacheSessionList` (`session-list.ts:33-60`, mit `performance.now`) bleibt im Hauptprozess.
- `matchStarts` und `withStartedFrom` (`sessions/started-from.ts:31-100`, etwa 75 Zeilen) werden rein und ziehen mit; das Lesen und Schreiben über `json-file` bleibt.
- Der Abgleich des Ordners nutzt `cwdMatches` aus Ticket 22 mit der Plattform als Parameter.

## Dateien

- `src/main/sessions/session-list.ts`, `started-from.ts` und ihre Tests
- neue Module unter `src/shared/sessions/`

## Abnahmekriterien

- [x] Der reine Teil liegt unter `src/shared/sessions/` mit seinen Tests.
- [x] `npm run quality` meldet keine neuen ungenutzten Exporte.
- [x] `npm run check` grün.

## Comments

2026-12-08, umgesetzt:

- `src/shared/sessions/session-list.ts`: `sessionsInside` (Abgleich des Ordners mit `cwdMatches` und der Plattform als Parameter, dazu die laufenden ohne Transkript aus der Abfrage), `isArchived`, `overviewFrom`, `sortByStart`, `summaryAcrossIds` und `subagentsWithStatus`, mit Tests. `src/shared/sessions/started-from.ts`: `matchStarts`, `withStartedFrom` und die Typen `StartCandidate`, `StartedFromPairs`; ihre Tests sind aus `src/main/sessions/started-from.test.ts` mit umgezogen.
- Im Hauptprozess bleiben `cacheSessionList` mit `performance.now`, Speicher und Suche von „gestartet aus“ (`createStartedFromStore` über `AppData`, `createStartedFromScanner`) und die Hülle in `session-list.ts`: `currentSessions`, `overviewOf`, `sessionsOf` und `isSessionInside` lesen über `TranscriptIndex`, `DesktopArchive` und `ActivityWatch` und rufen die reinen Funktionen.
- Auslegung: Nicht die ganze `session-list.ts` zieht um, sondern ihr reiner Teil. `currentSessions` und `sessionsOf` warten auf `TranscriptIndex` (Port, gemischt sync und async), dessen Abflachung das Review ausdrücklich verschiebt (`sessions/44`). Die reinen Module beschreiben die Formen aus `ports/claude-data.ts` (`LocatedSession`, `TranscriptSummary`, `FoundSubagent`, `StartedSession`) strukturell, wie es `subagent-status.ts` schon tut; `shared` darf `ports` nicht importieren.
- Außerhalb der Liste: `src/main/ports/claude-data.ts` exportiert `FoundSubagent` nicht mehr; nach dem Umzug nutzte es außerhalb der Datei niemand, und `npm run quality` hätte es als neuen ungenutzten Export gemeldet. Der einzige verbleibende Befund dort (`WindowRef` in `src/main/windows.ts`) bestand schon vorher.

