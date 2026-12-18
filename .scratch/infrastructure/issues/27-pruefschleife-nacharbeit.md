---
stage: verify
---

# 27: Prüfschleife nacharbeiten: Laufzeit, Ladefehler, Störmeldungen, Luft unter 150 Zeilen

**Früher:** `technik/249`

**What to build:** Die offenen Punkte nach infrastructure/24 (PR #97) schließen. Grundlage ist der `npm run check` vom 16.12.2026 (875 s Tests; Umgebung 22 %, Importe 20 %, Setup 16 %, Tests 36 %).

Entscheidungen:

1. Verzögert geladene Komponenten (`defineAsyncComponent`) brechen keinen Testlauf mehr ab, weil ihr Import nach dem Abbau der Umgebung endet. Die Lösung sitzt an einer Stelle für alle Komponententests, nicht je Test.
2. Testläufe sind ruhig: kein `TypeError` auf stderr aus `EnvironmentView.worktree-diff.test.ts`, übersprungene Fälle nennen ihren Grund, keine CSP-Warnung `webrtc` im E2E-Log.
3. `npm run check` wird gemessen und schneller: Setup-Dateien schlanker, `isolate: false` nur, wo Tests keinen Zustand teilen, Logik-Fälle aus `dom` in `renderer-node`.
4. Komponenten mit Skript knapp unter 150 Zeilen werden nach Zuständigkeit weiter geteilt, sodass jede wieder Luft hat (Ziel: höchstens 130).
5. Große Komponententests (`EnvironmentView.*.test.ts` und ähnliche) prüfen in `dom` nur die Verdrahtung; Logik-Fälle gehen an die Composables.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ein Komponententest mit einer verzögert geladenen Komponente endet ohne „after the environment was torn down“, ohne Vorabladen im Test.
- [x] `EnvironmentView.worktree-diff.test.ts` schreibt nichts auf stderr; jedes `skip` nennt seinen Grund; das E2E-Log hat keine CSP-Warnung.
- [x] `useOverviewRaster` gibt nur zurück, was die Komponente braucht.
- [x] `npm run check` ist messbar schneller, mit Vorher/Nachher im Ticket.
- [x] Kein Skript in `.vue` hat mehr als 130 Zeilen.
- [x] Die größten Komponententests sind kürzer, ihre Logik-Fälle stehen in `*.node.test.ts`.
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

### 17.12.2026: Laufzeit von `npm run check` (Entscheidung 3)

Alle Messungen unter Volllast: Andere Sessions (check, check:fast, E2E anderer Worktrees) hielten die 22 Kerne durchgehend bei 100 %, frei waren 4 bis 25 GB von 63,5 GB. Die Zahlen schwanken darum stark; Vergleiche liefen abwechselnd hintereinander, Worker fest über `MINIMAP_TEST_WORKERS`.

**Je Projekt, vorher (8 Worker):** renderer-node 53,5 s (Import 78 %), ssr 14,4 s, node 278,6 s (Tests 64 %, Import 33 %; 34 Dateien mit echtem Git tragen 886 von 1053 s Dateizeit, am langsamsten git-panel-native 150 s, git-panel-acceptance 95 s, interoperability.delegation 93 s), node-io 38,3 s, dom 405 s (Umgebung 41 %, Setup 31 %, Tests 12 %), lint 53,2 s.

**Übernommen:**

| Maßnahme | vorher | nachher |
| --- | --- | --- |
| `renderer-node` ohne Isolation (`setup-renderer-node.ts`), 4 Worker, je zwei Läufe | 413 s / 331 s | 36 s / 36 s |
| `dom` ohne Isolation (`setup-dom.ts`, `dom-reset.ts`, `gc()` je Datei), 4 Worker | 2987 s / 2093 s | 224 s / 303 s |
| dasselbe, 8 Worker | 1461 s (5 Dateien rot) | 159–199 s |
| Speicherspitze `dom`, 8 Worker | 1,75 GB | 3,1–3,7 GB (ohne `gc()` 6,8 GB) |
| `check` in Phasen: Tests neben Typprüfung → Lint → Build → Budget (`scripts/quality/check.mjs`) | Schritte nacheinander, 440 s außerhalb der Tests | diese 440 s laufen neben den Tests |

Geprüft mit gemischter Reihenfolge: renderer-node mit Seeds 11, 22, 33, 44, 79 und 1 bis 11 Workern, jedes Mal 2811 von 2811 Tests grün; dom mit Seeds 5, 6, 7, 77, 78 grün bis auf Fristen in `EnvironmentView.*`, die unter Last auch mit Isolation scheitern. Die Coverage bleibt gleich (Anweisungen 88,47 % → 88,46 %, Zweige 83,73 % → 83,73 %; die drei Dateien mit weniger Treffern gehören zu Tests, die im Nachher-Lauf an Fristen scheiterten).

Preis ohne Isolation: Ein Fall, dessen Frist abläuft, läuft im Worker weiter und kann die nächste Datei stören. Ein Lauf (8 Worker) hatte Fehler in 37 Dateien, viele mit Werten wie aus einer fremden Pinia; zwei Wiederholungen hatten nur 3 rote Dateien (Fristen in `EnvironmentView.*`). Die 37 Fehler lassen sich nicht sauber zwei abgelaufenen Fällen zuordnen, denn einige begannen, bevor `keys` und `ribbon` endeten, und die Folge je Worker steht nicht im Bericht. Die Ursache ist offen. Ursache der Fristabläufe in `EnvironmentView.*` war das kalte Nachladen der Inbox (bis 6 s) innerhalb der 5-s-Frist. Jetzt lädt `loadInbox` sie als `beforeAll`, und kein Fall dieser Dateien braucht noch über 1 s. Das ist ein Vorabladen in der Testdatei, aber nicht die Lösung für Kriterium 1: Das Abbau-Problem löst weiterhin `setup-dom.ts`.

Nebenbei behoben:
- `MainPages.test.ts`: Platzhalter je Fall in eigener Datei statt `vi.resetModules`.
- `FilePreview.tasks.test.ts`: Der Test klickte das Kästchen, bevor die neue Fassung gerendert war. Jetzt wartet er auf sie.
- `fileViewOf` aufgeteilt (zyklomatisch 24, blockierte `quality`).
- Doppelte Zeilen in `parallel-steps.mjs` zusammengefasst.

**Verworfen:**
- `ssr` ohne Isolation: 17,7 s statt 14,4 s.
- `node` ohne Isolation: Laut Vitest höchstens etwa 19 s Gewinn, dafür 50 Dateien mit `vi.mock`. Die Zeit liegt in den Git-Tests, nicht im Laden.
- `lint`: nicht probiert.
- Setup-Dateien nur verschlanken: Das verschiebt Zeit vom Setup in den Import.
- `forks` mit gedeckeltem Heap: Ein Worker lief bei 1 GB in einen OOM.
- `vmThreads`: siehe ADR 0010.
- `InboxView` in `EnvironmentView.*` per `vi.mock` ersetzen: Das brach andere Fälle.

**Ganzer `check`:**

| Lauf | Worker | Dauer | Tests | Speicherspitze | Ergebnis |
| --- | --- | --- | --- | --- | --- |
| vorher | 8 | 2831 s, nacheinander | 2259 s | nicht gemessen | rot: 21 Dateien (16 lint, 3 node, 2 dom), alle Fristen; `quality` rot (fileViewOf) |
| nachher | 4 | 2657 s, Phasen | 2610 s | 10,5 GB (`npm test` allein, nach dem Ende der Lint-Bahn) | rot: 18 Dateien (10 lint, 4 node, 2 node-io, 2 dom), alle Fristen unter Last |

Der Vergleich des ganzen `check` ist nicht sauber: Die Workerzahl ist verschieden, es gab je einen Lauf, und die Last war nicht gleich. Er ist nicht grün, weil die Lint-Regeltests (ESLint startet je Datei kalt), die echten Git-Tests in `node` und `claims`/`watch` in `node-io` unter 100 % fremder Last ihre Fristen reißen. Neu rot gegenüber vorher sind `claims`, `watch` (node-io), `dispatch` und `workflow.archive` (node). Darunter sind Assertions wie „expected 'running' to be 'completed'“, also Abfragen mit Frist, keine reinen Zeitüberschreitungen. Allein wiederholt sind node-io zweimal grün (127/127, 58 s und 69 s) und die vier node-Dateien grün (50/50). Keine Änderung dieses Tickets berührt sie außer den Phasen, die Lint und Typprüfung neben die Tests legen. Ob das mehr Fehler macht, ist nicht gemessen; der Gewinn der Phasen ist es auch nicht. Nach dem Fix der Inbox-Frist lief kein voller `check` mehr: Frei waren nur noch 16 GB, genau das Viertel, das frei bleiben soll; für einen weiteren `check` (bis 10,5 GB) war kein Platz. `npm run quality` und `npm run quality:change` sind grün („No issues in 367 changed files“).

Nach `loadInbox`: `dom` ganz, Standardreihenfolge, 2 Worker, zweimal grün (441/441 Dateien, 3724 Tests, 221 s und 266 s). node-io allein zweimal grün, die vier neu roten node-Dateien allein grün.

Bei den Ausgangswerten streut die Last stark: dom mit Isolation brauchte mit 8 Workern einmal 405 s, einmal 1461 s; renderer-node 53,5 s (8 Worker) gegen 331–413 s (4 Worker).

Offen: ein voller `check` auf ruhigem Rechner zum sauberen Vergleich mit gleicher Workerzahl; `lint` ohne Isolation messen; die langsamen Git-Dateien in `node` teilen.

**17.12.2026, Abschluss (PR #105):** CI auf dem Stand nach dem Merge von main und dem Umzug nach infrastructure/27 ganz grün (Linux-Prüfungen mit Unit-Tests ohne Isolation, fallow, E2E, Plattformjobs). `quality:change` lokal ohne neuen Fund.
- Kriterium 1: Den Abbau-Fehler löst `setup-dom.ts` zentral. `loadInbox` in drei `EnvironmentView.*`-Tests lädt vorab nur, damit das kalte Laden nicht in die Frist der Fälle fällt; als zulässig gewertet.
- Kriterium 5 offen: Nach dem Merge von main haben `SidebarHeading.vue` (152) und `SidePanel.vue` (135) wieder mehr als 130 Skriptzeilen; beides kam mit main.
- `TerminalPane.test.ts` und `ShellTerminal.test.ts` sind nach dem Merge wieder mains lange Fassung (main hat die Terminals neu gebaut).
- Ein voller `npm run check` auf einem ruhigen Rechner mit gleicher Workerzahl vorher/nachher fehlt; die Werte je Projekt stehen oben.

**17.12.2026, check vorher/nachher auf ruhigem Rechner:** Je zwei volle `npm run check` nacheinander, nie gleichzeitig, mit `MINIMAP_TEST_WORKERS=4` und ohne `CI`. Vorher ist 73006c62d (nach PR #97, eigener Worktree mit eigenem `npm ci`), nachher der Stand dieses Branchs. Die Dauer ist die Wandzeit des ganzen `check`; „davon Tests“ ist die Vitest-Dauer. Nachher laufen Lint, Typprüfung, Build und Tests in Phasen teilweise nebeneinander. Die Ausgaben liegen im Scratchpad unter `runs/check-<vorher|nachher>-<n>.log`.

| Lauf | Stand | Worker | Dauer gesamt | davon Tests | Ergebnis | freier Speicher/Last |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | vorher | 4 | 977 s | 793 s | grün (1498 Dateien, 14934 Tests) | vor dem Lauf 38,4 GB frei, 30 % Last; Tiefstand 35,6 GB frei, Spitze 100 %; node-Prozesse höchstens 4,9 GB |
| 1 | nachher | 4 | 567 s | 506 s | grün (1611 Dateien, 15606 Tests) | vor dem Lauf 38,7 GB frei, 9 %; Tiefstand 32,5 GB frei, Spitze 83 %; node-Prozesse höchstens 8,3 GB |
| 2 | vorher | 4 | 913 s | 754 s | grün (1498 Dateien, 14934 Tests) | vor dem Lauf 38,5 GB frei, 22 %; Tiefstand 37,1 GB frei, Spitze 81 %; node-Prozesse höchstens 3,4 GB |
| 2 | nachher | 4 | 536 s | 495 s | grün (1611 Dateien, 15606 Tests) | vor dem Lauf 38,3 GB frei, 10 %; Tiefstand 32,9 GB frei, Spitze 87 %; node-Prozesse höchstens 7,8 GB |

Alle vier Läufe sind grün, es gab keine roten Dateien und keine Fristabläufe. Fazit: Bei gleicher Workerzahl braucht `check` nachher im Mittel 552 s statt 945 s (etwa 42 % weniger), die Tests allein 501 s statt 774 s (etwa 35 % weniger), bei höherer Speicherspitze der node-Prozesse (bis 8,3 GB statt 4,9 GB, weiter innerhalb des Budgets). Die Last vor den Läufen war nicht null (9 bis 30 %), bei vorher etwas höher; die Streuung zwischen den Paaren ist klein (vorher 64 s, nachher 31 s). Die Dateizahl ist nachher größer, weil der Stand mit main und neuen Tests zusammengeführt ist; der Vergleich läuft deshalb nachher mit mehr Arbeit; der Gewinn ist eher unterschätzt.

**17.12.2026, Nacharbeit (PR #106):** Die offenen Punkte des Abschlusses sind geschlossen.
- Kriterium 5: `SidebarHeading.vue` 142 → 99 (`frame/sidebar-heading-actions.ts`), `EnvironmentView.vue` 131 → 108 (`use-environment-lifecycle.ts`); kein `.vue`-Skript über 130. ESLint bleibt bei 150; die 130 sind Luft, keine Grenze.
- Terminals aus main nach der Composable-Regel: Entscheidungen in `terminal/terminal-actions.ts`, `terminal/terminal-mouse.ts`, `sessions/attach-outcome.ts`, `terminal/shell-stream.ts`, `terminal/terminal-focus.ts`; `TerminalPane.test.ts` 34 → 22, `ShellTerminal.test.ts` 26 → 20, `TerminalView.test.ts` 7 → 4 Fälle, Abdeckung je Datei gleich oder besser.
- 37 rote dom-Dateien: zwei Lecks ohne Isolation gefunden und behoben. (1) Nachläufer abgelaufener Fälle vererbten die aktive Pinia (449 von 458 Dateien begannen mit der Pinia der Vorgängerin) und eingehängte Komponenten; `setup-dom.ts` ruft jetzt vor und nach jeder Datei `forgetApp()` und setzt echte Timer. (2) `mocksModules` übersah `import …` von Testhilfen mit `vi.mock`; mit sechs Dateien eines Workers vorher 4 von 10 Seeds rot, nachher 0 von 4. Beide mit Probe-Test rot→grün. Dass sie genau den alten Lauf erklären, ist nicht beweisbar (keine Reihenfolge je Worker erhalten). Restrisiko: Ein Fall, der nach seiner Frist weiterläuft, kann eine laufende Datei stören.
- Voller `check` vorher/nachher auf ruhigem Rechner: siehe Absatz oben.
