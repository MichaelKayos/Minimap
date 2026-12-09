---
stage: build
---
# 70: Ordnerstruktur aufräumen: Quelltext, Tests, E2E und Skripte nach Aufgabe gruppieren

**What to build:** Nach den Wellen von `fundament` liegen viele Dateien flach nebeneinander: `src/main` hat rund 60 Einträge auf oberster Ebene (Fenster, Sitzungen, Beenden, Seitenleiste, Diagnose, Terminal …), `src/renderer/src` 74 und `src/renderer/src/components` 72, `tests/e2e/minimap.e2e.mjs` ist eine große Datei für alle Bereiche, und `scripts/` mischt Paketprüfung, Messungen und Qualität. Danach liegt jede Datei in einem Ordner nach ihrer Aufgabe (beim Oberflächen-Code nach Bereich), die Tests spiegeln die Ordner des Quelltexts, und das Verhalten ist unverändert. Das geschieht in vier Schritten, jeder mit eigenem Commit, eigenem `npm run check` und eigenem Review.

**Type:** task

**Status:** ready-for-agent

**Blocked by:** technik/140, technik/149, technik/150, technik/152, technik/153, technik/155, technik/156, technik/157, technik/158, codebase-quality/69

Bezug: Plan [Fundament](../../technik/specs/fundament.md), Abschluss; Schichtregeln aus `technik/143`, `157`, `158` (`eslint.config.js`) und die Zonen in `.fallowrc.jsonc`.

## Entwurf

Allgemein für jeden Schritt:

- Nur verschieben und Importe nachziehen (`git mv`, damit die Geschichte bleibt). Keine Logik ändern, keine Umbenennung von Funktionen, keine neuen Module außer Ordnern mit Index-Dateien, wo die Zonen sie verlangen; lieber keine `index.ts`, die nur weiterreicht.
- Zuerst eine Tabelle „alt → neu“ unter `## Comments` (je Schritt), dann verschieben.
- Die Schichtregeln in `eslint.config.js` und die Zonen in `.fallowrc.jsonc` ziehen mit den Pfaden mit, ohne eine Grenze zu lockern: Was vorher verboten war, bleibt verboten. Lint-Tests mit festen Pfaden (`tests/lint/*`) ziehen mit.
- Keine neue Unterdrückung, kein `eslint-disable`, kein `fallow-ignore`, keine erhöhte Obergrenze (Zustand auf Modulebene, Einstiegsbudget `scripts/entry-budget.json`).
- Doku, die Pfade nennt (`docs/agents/*`, `docs/adr/*` im Abschnitt „Stand“, `CLAUDE.md`, Kommentare im Quelltext), zieht mit. Historische Reviews unter `docs/review/` bleiben, wie sie sind.

Schritt 1: `src/main`, `src/preload` und `src/shared` samt ihren Tests.

- Lose Dateien in `src/main` nach Aufgabe in Ordner (etwa Fenster, Sitzungen, Beenden und Rückfragen, Seitenleiste, Diagnose, Terminal, Claude-Prüfung); bestehende Ordner (`app`, `ipc`, `ports`, `adapters`, `explorer`, `workflow`, `git`, `page`, `sessions`, `setup`, `rename`) bleiben und nehmen auf, was zu ihnen gehört. `src/shared` ebenso (Befehls-Register `commands.ts`, `app-menu-commands.ts`, `entry-menu-commands.ts` zusammen). `src/preload` hat zwei Dateien und bleibt, wenn nichts dagegen spricht.
- `tests/unit/main`, `tests/unit/shared`, `tests/unit/preload` spiegeln die neuen Ordner.
- Dazu: Einrückung der Zeile `{ "from": "main", … }` in `.fallowrc.jsonc` (12 statt 6 Leerzeichen); veraltete Kommentare, die noch `workflow/write.ts` nennen (`src/shared/workflow/write-plan.ts`, `src/shared/workflow/apply-change.ts`, `src/main/adapters/node-files/write.ts`, `src/main/adapters/node-files/resolve.ts`).

Schritt 2: `src/renderer/src` samt Tests.

- `components/` nach Bereich in Unterordner (etwa Sitzungen, Terminal, Explorer und Vorschau, Board schon unter `workflow/`, Canvas, Dialoge, Rahmen); die losen Dateien in `src/renderer/src` ebenso, unter Beachtung der Schichten (rein, `composables/`, `stores/`, `components/`, Einstieg `main.ts`).
- `tests/unit/renderer` spiegelt die neuen Ordner.
- Das Einstiegsbudget zählt Bytes des Quelltexts, längere Importpfade wachsen mit. Passt der Schritt nicht ins Budget, steht das mit Zahlen unter `## Comments`, und der Schritt hält an, statt das Budget zu erhöhen.

Schritt 3: E2E.

- `tests/e2e/minimap.e2e.mjs` je Bereich in eigene Dateien teilen, ohne einen Titel eines Falls zu ändern; die Hilfs- und Aufbaudateien (`fixtures.mjs`, `profile.ts`, `fake-claude-*.cjs`, `terminal-fixture.cjs`, Vite-Konfigurationen, `main*.ts`) gruppieren.
- Die Zahl der Fälle je Stufe bleibt gleich (Stand vor dem Schritt: `fake` 103 bestanden / 6 übersprungen, `real` 3 / 1, `sprache` 1, `englisch` 1); die Liste der Titel vorher und nachher ist gleich (sortiert verglichen).

Schritt 4: `scripts/` nach Aufgabe gruppieren (etwa Paket bauen und prüfen, Messungen, Qualität und Budget, Lizenzen, Installation); `package.json`-Skripte und CI-Aufrufe ziehen mit.

Nicht Teil davon: Logik ändern, Module zusammenlegen oder teilen, Namen von Funktionen oder Typen ändern.

## Abnahmekriterien

- [ ] Schritt 1: `src/main`, `src/preload`, `src/shared` und ihre Tests sind nach Aufgabe gruppiert; Tabelle alt → neu unter `## Comments`; Einrückung in `.fallowrc.jsonc` und die veralteten `write.ts`-Kommentare sind berichtigt; `npm run check` grün.
- [ ] Schritt 2: `src/renderer/src` und `tests/unit/renderer` sind nach Bereich gruppiert; Tabelle alt → neu unter `## Comments`; das Einstiegsbudget ist unverändert; `npm run check` grün.
- [ ] Schritt 3: `minimap.e2e.mjs` ist je Bereich geteilt und die Aufbaudateien sind gruppiert; Titel und Zahl der Fälle je Stufe sind vorher und nachher gleich.
- [ ] Schritt 4: `scripts/` ist nach Aufgabe gruppiert, alle `npm`-Skripte laufen; `npm run check` grün.
- [ ] Keine Grenze in `eslint.config.js` oder `.fallowrc.jsonc` ist gelockert, keine Unterdrückung und keine Obergrenze ist dazugekommen; `npm run quality:change` meldet je Schritt keinen neuen Befund.
- [ ] E2E (alle Stufen) ist nach Schritt 2, 3 und 4 grün.

## Comments

- 2026-12-09, angelegt aus dem Abschluss von `fundament` (Auftrag: ganzes `src/` – main, preload, shared, renderer – nach Aufgabe gruppieren, Tests gespiegelt, E2E und Skripte ebenso; Einrückung in `.fallowrc.jsonc` gehört zu Schritt 1). Je Schritt ein Commit `codebase-quality/70: Schritt N – …`, ein Lauf von `npm run check` und ein Review.
- 2026-12-09, Stand vor dem Aufräumen: Einstiegsbudget 1254630 von 1254642 Bytes (12 frei, nach dem Merge von `terminal/27`).
