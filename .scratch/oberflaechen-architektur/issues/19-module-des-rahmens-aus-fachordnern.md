---
stage: verify
---

# 19: Module des Rahmens aus Fachordnern holen

**What to build:** Module, die Zustand oder Verhalten der Hülle halten, aber in einem Fachordner liegen, ziehen in den Rahmen oder nach gemeinsam.

**Type:** task

**Blocked by:** 17

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 0 · Entscheidungen 39, 60

**Anforderungen:** A1, A21

Nicht hier: `explorer/file-drag.ts` (5 Importe aus Ablagezonen) zieht mit dem bestehenden Ticket 07 um; darauf wartet erst Ticket 63.

## Abnahmekriterien

- [x] `sessions/split-view.ts` (Geometrie der Felder, 5 Importe aus dem Rahmen) und `terminal/alt-alone.ts` (Alt allein öffnet das App-Menü) liegen unter `src/renderer/src/frame/`, mit gespiegelten Tests.
  - Prüfung: standard · Importe aus dem Rahmen in `sessions/split-view` und `terminal/alt-alone`: 0 · manual
  - Beleg: test · split-view und alt-alone mit gespiegelten Tests unter frame/ im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] `explorer/fuzzy.ts` (7 von 9 Importeuren in der Suche) liegt dort, wo Suche und Explorer es ohne Import eines Bereichs erreichen.
  - Prüfung: standard · Importe aus `search` in `explorer/fuzzy`: 0 · manual
  - Beleg: test · util/fuzzy.ts, neutral in .fallowrc.frame.jsonc; fuzzy.node.test.ts im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] Die Erlaubnisliste aus Ticket 17 ist um diese Einträge kürzer.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
  - Beleg: befehl · 9 Zeilen gestrichen, 368 auf 359 (Kommentar) · f7e1724df
- [x] Gegenüber `main` ist keine `expect(`-Zeile in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile · manual
  - Beleg: befehl · git diff -M bd8fa8bdc f7e1724df -- tests: keine entfernte oder geänderte expect(-Zeile · f7e1724df

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, gebaut (Branch `pr-357/oberflaechen-architektur-19`), nur Umzüge und Importpfade, kein Verhalten geändert.
  - **In den Rahmen:** `sessions/split-view.ts` und `terminal/alt-alone.ts` liegen unter `src/renderer/src/frame/`, ihre Tests gespiegelt unter `tests/unit/renderer/src/frame/`. `split-view.ts` importiert nur `frame/layout.ts` und den Typ `PaneId` aus `src/shared/pane.ts` (steht in `neutralShared`), `alt-alone.ts` importiert nichts; also kein neuer Import in einen Bereich. Genutzt werden beide nur vom Rahmen: `split-view` von 5 Dateien der „Einteilung“ und vom Store `view-panes` (Klasse Rahmen), `alt-alone` von `TitleBarShell.vue`.
  - **Nach gemeinsam:** `explorer/fuzzy.ts` liegt in `src/renderer/src/util/`. `docs/architecture.md` sieht den Ordner für Helfer ohne Bereich vor, `.fallowrc.frame.jsonc` führt ihn als neutral. Nicht `src/shared/util`, weil nur der Renderer das Modul nutzt, und nicht `search/`, weil die Vorschau sonst die Suche importieren müsste. Das Modul selbst importiert nichts.
  - **Zählung von `fuzzy`:** 9 Importeure unter `src`, davon 8 in der Suche (2 in `components/search`, 6 in `search`) und 1 in der Vorschau (`preview/document-search.ts`); der Explorer importiert es nicht. Das Ticket nennt 7 von 9.
  - **Importe der alten Pfade** unter `src` und `tests`: 0.
  - **Ausgangslisten:** 368 → 359 Zeilen, nur Streichungen: `sessions.txt` 6, `explorer.txt` 2, `terminal.txt` 1.
  - **`expect(`-Zeilen:** gegenüber dem Ausgangsstand `18e676a9f` keine entfernt oder geändert. Zwei Zeilen in `fuzzy.node.test.ts` nennen weiter `explorer/fuzzy.ts`; der Pfad ist dort nur ein Suchtext.
  - **Geprüft:** `vitest run` auf `tests/lint/rahmen-liste.test.ts` und die 8 geänderten Testdateien (150 Tests grün), `vue-tsc --noEmit -p tsconfig.web.json` ohne Fehler, `fallow architecture --cycles` ohne Befund, ESLint, oxlint und oxfmt auf den geänderten Dateien. Nicht gelaufen: `quality:static`, E2E und CI.
- 2026-12-25, Kriterien belegt auf `f7e1724df` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51783498278 „Entwurf grün“) und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; `Entwurf grün` gibt keinen Merge frei.
