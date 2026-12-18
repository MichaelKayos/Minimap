---
stage: verify
---
# 18: Duplikate im übrigen Code auflösen

**Früher:** `codebase-quality/12`

**What to build:** Die 7 kleinen Klon-Gruppen außerhalb von Vue und Tests sind aufgelöst.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Aufgelöst:
  - [x] `src/main/adapters/platform/unix.ts` (zwei Gruppen, um Zeile 206/243 und 215/261)
  - [x] `src/main/workflow/write.ts` (zwei Gruppen, um Zeile 506/610 und 528/624)
  - [x] `src/shared/workflow/markdown.ts` (um Zeile 390/532)
  - [x] `scripts/diagnose-terminal-colors.mjs`, `scripts/measure-terminal.mjs`, `scripts/measure-pty-start.mjs` (zwei Gruppen)
- [x] `npm run quality -- dupes` meldet außerhalb von Vue und Tests keine Klon-Gruppe mehr.
- [x] `npm run check` grün.

## Comments

Zeilen nach dem Bericht vom 2026-12-07, nach dem Merge von PR20 unverändert (`../research/fallow/bericht-2026-12-07-nach-pr20.md`); sie können sich durch andere Tickets verschieben. Entscheidung 5 in Ticket 05.
- fallow Klon-Gruppen: 57 → 50 gesamt, außerhalb von Vue und Tests 7 → 0. `npm run check` Exit 0 (1643 Tests grün).
- `unix.ts`: gemeinsame `collect()` (Ausgabe sammeln, Zeitlimit, Fehler, Ende) für `runDirect` und `runInLoginShell`. `write.ts`: `findFeature()` und `writeSpec()` für `setFeatureSunset` und `editFeature`. `markdown.ts`: `editBody()` und `commentsHeading()`. Skripte: `scripts/lib/run-child.mjs` (`runChild`), im Unterordner, damit es kein weiterer Einstiegspunkt aus `scripts/*.mjs` wird; fallow meldet keine neue Datei und keinen Export als ungenutzt. Verhalten unverändert; die Skripte wurden nur auf Syntax geprüft (`node --check`), nicht gegen ein echtes claude gestartet.
- Nach dem Merge von PR20 (fb961bb) kamen mit „Gestartet aus“ (sessions/43) und dem Linux-Rauchtest 4 Klon-Gruppen dazu; aufgelöst im Commit „18: Klone aus fortlaufendem Lesen und Rauchtests aufgelöst“. `started-sessions.ts` ↔ `subagents.ts` (drei Gruppen): Das fortlaufende Lesen eines Transkripts (Ausschnitte bis hinter die letzte ganze Zeile, Verdoppeln bei überlangen Zeilen, Neubeginn, wenn die Datei kürzer wurde, nacheinander statt gleichzeitig, Fehler behalten den Stand) steht jetzt in `follow-lines.ts` (`followLines`); `followStarts` und `followEndings` geben nur noch an, was sie mit den Zeilen machen, was beim Kürzen wegfällt und welche Kopie sie liefern. Vorher festgehalten mit zwei neuen Tests gegen den alten Stand: überlange Zeile bei `followEndings` und eigene Kopie je Aufruf bei beiden. `smoke-linux-package.mjs` ↔ `smoke-win-package.mjs`: `workFolders()` in `scripts/lib/smoke.mjs` legt die vier Ordner des Laufs an. Die Rauchtests brauchen ein gepacktes Paket und wurden hier nicht gestartet, nur mit `node --check` geprüft und `workFolders` einmal in einem Temp-Ordner aufgerufen.
