# fallow: CRAP-Befunde gesichtet (2026-12-08)

Sichtung für Ticket 17: jeder CRAP-Befund ab 30 mit gemessener Coverage, eingeordnet nach der festen Regel aus Ticket 17 und, bis auf 19 ohne Einordnung, auf die Tickets 18–31 verteilt. Löst den Bericht `crap-2026-12-08.md` (Ticket 13, Stand vor 14–16 und ohne `.vue`-Coverage) als Arbeitsgrundlage ab.

- Stand: Branch `claude/codebase-quality-tickets` auf 1142c4c (nach den Tickets 14–16 und dem Nachtrag zu 13: Coverage auch für `.vue`). Die Zeilennummern gelten für diesen Stand.
- Werkzeug: fallow 3.54.0; Coverage `@vitest/coverage-v8` 5.1.2, Istanbul-JSON in `coverage/coverage-final.json`, erfasst `src/**/*.ts`, `src/**/*.vue` und `scripts/**/*.mjs` (auch Dateien, die kein Test lädt). `tests/**` ist nicht erfasst.
- Schwellen: zyklomatisch 20, kognitiv 15, CRAP 30 (`health.maxCrap`, jetzt ausdrücklich in `.fallowrc.jsonc`).

## Befehle

```sh
npm test
node scripts/quality.mjs health --format json > health.json
```

`scripts/quality.mjs` gibt `coverage/coverage-final.json` über `FALLOW_COVERAGE` an fallow (`summary.coverage_model: istanbul`). Gezählt sind alle Befunde mit einem Wert `crap`, je Befund `crap`, `coverage_pct`, `coverage_source`, `cyclomatic`, `cognitive`:

```sh
node -e "const j=require('./health.json');const c=j.findings.filter(f=>f.crap!=null);const n={};for(const f of c){const k=f.exceeded+' '+f.coverage_source;n[k]=(n[k]||0)+1}console.log(j.findings.length,c.length,n)"
```

## Vergleich: fallow vergleicht mit „ab“, nicht „über“

Laut `node_modules/fallow/schema.json` meldet fallow CRAP-Werte „at or above“ `maxCrap`, also ab 30,0 einschließlich. Eine Funktion ohne Abdeckung mit zyklomatisch 5 hat CRAP 5² + 5 = 30 und ist ein Befund; 58 der 180 Befunde liegen genau bei 30. **Abweichung von Ticket 17:** Das Ticket nennt als Zielwert „CRAP ≤ 30“; das wäre für diese 58 schon erfüllt, ohne dass fallow aufhört, sie zu melden, und Ticket 06 bliebe rot. Die Kriterien in 18–31 heißen darum „CRAP unter 30, also kein fallow-Befund mehr“.

Komplexität dagegen meldet fallow erst über der Schwelle: Kein Befund trägt `exceeded` mit `cyclomatic` oder `cognitive`, auch die vier Funktionen genau bei kognitiv 15 nicht.

## Coverage-Modell

| | ohne `.vue` (wie Ticket 13) | mit `.vue` (jetzt) |
| --- | --- | --- |
| Befunde insgesamt | 153 | 182 |
| davon mit CRAP-Wert | 151 | 180 |
| CRAP gemessen (`istanbul`) | 73 | 158 |
| CRAP geschätzt (`estimated`) | 78 (56 Vue, 21 `tests/`, 1 `src/main`) | 22 (21 `tests/`, 1 `src/main`) |
| Dateien in der Coverage | 308 | 449 (141 `.vue`) |

Die 29 zusätzlichen Befunde sind Komponentenfunktionen, die die Schätzung über den Modulgraphen für teilweise abgedeckt hielt und die gemessen bei 0 % liegen. Kein Befund ist durch die Messung weggefallen. Die übrigen 2 der 182 Befunde haben keinen CRAP-Wert: die Templates von `EnvironmentView.vue` (zyklomatisch 77, kognitiv 82) und `SessionSwitcher.vue` (kognitiv); sie gehören zu Ticket 16 und sind hier nicht eingeordnet. fallow gibt Templates keinen CRAP-Wert.

Geschätzt bleiben:

- 21 Funktionen in `tests/`: Der Ordner steht nicht in `coverage.include`. Für E2E-Code würde auch eine Messung nichts ändern, weil Vitest ihn nicht ausführt.
- `src/main/explorer/canvas-watch.ts` `check` (Zeile 102): Die Datei hat zwei Funktionen namens `check`; die Coverage nennt die zweite `check_2` (in Tests 18-mal aufgerufen), fallow ordnet sie nicht zu und schätzt (CRAP 31,6).

## Einordnung

Regel aus Ticket 17: über zyklomatisch 20 oder kognitiv 15 → „Code vereinfachen“, sonst → „Test ergänzen“ (Vitest, Komponenten mit Vue Test Utils); passt keins, steht die Funktion unter `## Comments` von Ticket 17.

| Bereich | Test ergänzen | Code vereinfachen | ohne Einordnung | Tickets |
| --- | --- | --- | --- | --- |
| Workflow-Board | 44 | 0 | 0 | 18, 19 (Unit), 20, 21 (Komponenten) |
| Explorer und Canvas | 36 | 0 | 0 | 22 (Unit), 23, 24 (Komponenten) |
| übriger Code | 81 | 0 | 19 | 25–28 (Unit), 29–31 (Komponenten) |
| **Summe** | **161** | **0** | **19** | 14 Tickets |

**Kein Befund fällt unter „Code vereinfachen“.** Die Komplexitätsbefunde haben 14–16 abgebaut; alle 180 CRAP-Befunde liegen bei zyklomatisch höchstens 19 und kognitiv höchstens 15. Grenzfälle genau bei kognitiv 15: `stores/workflow.ts` `startTicketSession`, `writeLink`, `setSunset` und `tests/lint/gebuendelte-pakete.test.ts` `runtimeImports`. Die höchste Zyklomatik ist 19 (`startTicketSession`, 64 % abgedeckt); jede Funktion lässt sich darum allein durch Tests unter 30 bringen (bei voller Abdeckung ist CRAP = zyklomatisch).

Bereiche wie in 14–16: Workflow-Board sind `components/workflow/`, `stores/workflow.ts`, `workflow-images.ts`, `src/main/workflow/` und die IPC-Route `workflow`. Explorer und Canvas sind `src/main/explorer/`, `stores/explorer.ts`, `stores/editing.ts` (Bearbeiten in der Vorschau), `FileExplorer.vue`, `FilePreview.vue` und `canvas/`. Alles andere ist übriger Code, auch `FileSearch.vue` und `SetupDialog.vue` (wie in 16), `scripts/` und `tests/`.

Komponenten-Tickets (20, 21, 23, 24, 29–31) warten auf Ticket 40 (Vue Test Utils, DOM-Umgebung, Fake-API); die Unit-Tickets sind frei. Viele überschneiden sich mit den Tickets 42–55 aus der Erkundung E2E → Unit; das steht in jedem Ticket.

### `tests/` und `scripts/`

Nach der Regel gilt für sie dasselbe wie für App-Code. Entscheidend ist, ob ein Vitest-Test den Wert von fallow überhaupt ändern kann:

- **Test ergänzen** (Ticket 28): `scripts/scratch-migration/` (reine Textfunktionen, `rewrite.test.ts` gibt es schon) und Test-Helfer, die sich ohne Playwright ausführen lassen: `tests/fakes/platform.ts` `runClaude`, `tests/e2e/fixtures.mjs` `seedFixtures`, aus `tests/e2e/support/harness.mjs` die reine Textfunktion `selector` und die Warteschleife `waitUntil` (beide ohne `page()`, aber in einer Datei, die `@playwright/test` importiert; für den Test in ein eigenes Modul ziehen) und `tests/lint/gebuendelte-pakete.test.ts` `runtimeImports`. Letztere ruft der Test schon auf, aber Vitest nimmt Testdateien immer aus der Coverage aus (geprüft: `npx vitest run tests/lint/gebuendelte-pakete.test.ts --coverage --coverage.include=tests/lint/gebuendelte-pakete.test.ts` schreibt keinen Eintrag); sie muss in ein Hilfsmodul. Die Module müssen in `coverage.include`.
- **Ohne Einordnung** (19, unter `## Comments` von Ticket 17): Funktionen in Playwright-Specs (`minimap.e2e.mjs`, `real/start.e2e.mjs`), die übrigen vier im Playwright-Gerüst `tests/e2e/support/harness.mjs` (Fixture `minimapTest`, Ereignis `console-message`, `keys` über `page().keyboard`, die Pfeilfunktion bei Zeile 173 im Hauptprozess der App), in `tests/e2e/run.mjs` (startet die E2E-Stufen schon beim Import) und in den Mess- und Smoke-Skripten `scripts/measure-pty-start.mjs`, `scripts/measure-terminal.mjs`, `scripts/smoke-win-package.mjs` (brauchen ConPTY, ein echtes `claude` oder das gepackte Programm). Ein Unit-Test müsste genau das ersetzen, was sie prüfen oder messen. Vereinfachen hieße bei 0 % zyklomatisch höchstens 4 je Funktion; die Regel sieht das für sie nicht vor (sie liegen unter 20/15). Der Nutzer entscheidet.

## Bekannte Grenzen

- Pfade, die nur E2E prüft, zählen als ungetestet; E2E-Coverage wird nicht gemessen (Entscheidung in Ticket 17).
- Die SSR-Tests der Komponenten (`render.testutil.ts`) erreichen nur den Weg bis vor `onMounted`. Handler, Watcher und alles nach dem Einhängen bleiben bei 0 %, bis Tests mit Vue Test Utils sie aufrufen. Kein Vue-Befund ist darum teilweise abgedeckt.
- `npm run quality` liest die Coverage, die auf der Platte liegt; nach `npm test -- <datei>` sind es Teilwerte.
- Zeilennummern und die Pfeilfunktionen (in den Tickets mit dem umgebenden Aufruf benannt) gelten für 1142c4c.

## Befunde

Spalten: CRAP, gemessene Abdeckung der Funktion, zyklomatisch, kognitiv, Herkunft der Abdeckung, Einordnung, Ticket. `renderer/` steht für `src/renderer/src/`.

### Workflow-Board (44)

| Datei | Funktion | Zeile | CRAP | Abdeckung | zykl. | kogn. | Coverage | Einordnung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `src/main/ipc/routes/workflow.ts` | Pfeilfunktion Handler von `workflow.saveConfig` | 121 | 156 | 0 % | 12 | 13 | gemessen | Test ergänzen | 19 |
| `src/main/ipc/routes/workflow.ts` | Pfeilfunktion Handler von `workflow.storeConfigInRepo` | 155 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 19 |
| `src/main/workflow/preferences.ts` | `setBoardPreferences` | 45 | 72 | 0 % | 8 | 7 | gemessen | Test ergänzen | 19 |
| `src/main/workflow/watch.ts` | `watchTemplates` | 96 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 19 |
| `src/main/workflow/watch.ts` | `read` | 139 | 132 | 0 % | 11 | 12 | gemessen | Test ergänzen | 19 |
| `renderer/components/workflow/BoardSunset.vue` | `revive` | 23 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 20 |
| `renderer/components/workflow/ConfigTemplatesTab.vue` | `canSave` | 94 | 42 | 0 % | 6 | 2 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/ConfigTemplatesTab.vue` | `request` | 138 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/ConfigTemplatesTab.vue` | `reasonOf` | 221 | 30 | 0 % | 5 | 1 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/ConfigTemplatesTab.vue` | `save` | 236 | 156 | 0 % | 12 | 12 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/ConfigTemplatesTab.vue` | `remove` | 314 | 56 | 0 % | 7 | 5 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/EditFeatureDialog.vue` | `revive` | 53 | 30 | 0 % | 5 | 5 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/EditFeatureDialog.vue` | `save` | 67 | 90 | 0 % | 9 | 7 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/FeatureList.vue` | `onKey` | 83 | 56 | 0 % | 7 | 4 | gemessen | Test ergänzen | 20 |
| `renderer/components/workflow/LinkTicketDialog.vue` | `tickets` | 33 | 30 | 0 % | 5 | 2 | gemessen | Test ergänzen | 20 |
| `renderer/components/workflow/NewFeatureDialog.vue` | `describe` | 82 | 30 | 0 % | 5 | 7 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/NewFeatureDialog.vue` | `create` | 96 | 110 | 0 % | 10 | 7 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/NewTicketDialog.vue` | `create` | 100 | 90 | 0 % | 9 | 8 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/NewTicketImages.vue` | `add` | 43 | 72 | 0 % | 8 | 9 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/NewTicketImages.vue` | `paste` | 77 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/NewTicketImages.vue` | `drop` | 101 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/ticket-next-step.ts` | `primary` | 55 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 18 |
| `renderer/components/workflow/TicketCriteria.vue` | Pfeilfunktion `.then()` nach `addCriterion` | 47 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 20 |
| `renderer/components/workflow/TicketDetails.vue` | `keydown` | 108 | 240 | 0 % | 15 | 12 | gemessen | Test ergänzen | 20 |
| `renderer/components/workflow/TicketStatusMenu.vue` | `choose` | 45 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 20 |
| `renderer/components/workflow/TicketStatusMenu.vue` | `onToggleKey` | 55 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 20 |
| `renderer/components/workflow/WorkflowBoard.vue` | `keyMove` | 94 | 182 | 0 % | 13 | 13 | gemessen | Test ergänzen | 20 |
| `renderer/components/workflow/WorkflowConfigDialog.vue` | Pfeilfunktion `watch(() => workflow.config, …)` | 68 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/WorkflowConfigDialog.vue` | `tabKey` | 107 | 90 | 0 % | 9 | 9 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/WorkflowConfigDialog.vue` | `save` | 207 | 110 | 0 % | 10 | 8 | gemessen | Test ergänzen | 21 |
| `renderer/components/workflow/WorkflowDialog.vue` | `keydown` | 46 | 42 | 0 % | 6 | 5 | gemessen | Test ergänzen | 20 |
| `renderer/stores/workflow.ts` | `describeChange` | 154 | 182 | 0 % | 13 | 1 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `clearSuccess` | 334 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `useSnapshot` | 434 | 72 | 0 % | 8 | 6 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `saveConfig` | 477 | 42 | 0 % | 6 | 5 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `storeConfigInRepo` | 495 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `update` | 728 | 110 | 0 % | 10 | 12 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `moveTicket` | 794 | 56 | 0 % | 7 | 6 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `undoMove` | 813 | 72 | 0 % | 8 | 6 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `startTicketSession` | 907 | 36,4 | 63,6 % | 19 | 15 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `reportStartFailure` | 948 | 30 | 0 % | 5 | 5 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `writeLink` | 1052 | 156 | 0 % | 12 | 15 | gemessen | Test ergänzen | 18 |
| `renderer/stores/workflow.ts` | `setSunset` | 1147 | 132 | 0 % | 11 | 15 | gemessen | Test ergänzen | 18 |
| `renderer/workflow-images.ts` | `ticketImageOf` | 43 | 30 | 0 % | 5 | 7 | gemessen | Test ergänzen | 18 |

### Explorer und Canvas (36)

| Datei | Funktion | Zeile | CRAP | Abdeckung | zykl. | kogn. | Coverage | Einordnung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `src/main/explorer/canvas-watch.ts` | `check` | 102 | 31,6 | geschätzt (partial) | 10 | 11 | geschätzt | Test ergänzen | 22 |
| `src/main/explorer/open-entry.ts` | `openEntry` | 70 | 110 | 0 % | 10 | 11 | gemessen | Test ergänzen | 22 |
| `src/main/explorer/save.ts` | `describe` | 70 | 72 | 0 % | 8 | 3 | gemessen | Test ergänzen | 22 |
| `src/main/explorer/watch.ts` | `follow` | 63 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 22 |
| `src/main/explorer/watch.ts` | `read` | 102 | 72 | 0 % | 8 | 8 | gemessen | Test ergänzen | 22 |
| `src/main/explorer/watch.ts` | `showExplorerFolders` | 163 | 30 | 0 % | 5 | 6 | gemessen | Test ergänzen | 22 |
| `renderer/components/canvas/CanvasView.vue` | Pfeilfunktion `watch(files, (current) => …)` | 183 | 110 | 0 % | 10 | 9 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `sources` | 239 | 182 | 0 % | 13 | 12 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `centerOfSurface` | 346 | 90 | 0 % | 9 | 4 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `knownVault` | 373 | 110 | 0 % | 10 | 10 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | Pfeilfunktion `watch(files, () => …)` | 392 | 72 | 0 % | 8 | 8 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `onConnect` | 449 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `onReconnect` | 461 | 72 | 0 % | 8 | 6 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `dropTarget` | 473 | 72 | 0 % | 8 | 7 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `onConnectEnd` | 486 | 90 | 0 % | 9 | 6 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `onDoubleClick` | 499 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `dragStart` | 522 | 42 | 0 % | 6 | 3 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `dragMove` | 533 | 72 | 0 % | 8 | 7 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `dragStop` | 543 | 56 | 0 % | 7 | 7 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `ownsKey` | 562 | 182 | 0 % | 13 | 9 | gemessen | Test ergänzen | 23 |
| `renderer/components/canvas/CanvasView.vue` | `notice` | 607 | 42 | 0 % | 6 | 6 | gemessen | Test ergänzen | 23 |
| `renderer/components/FileExplorer.vue` | Pfeilfunktion `watch(() => deleting.current, …)` | 98 | 72 | 0 % | 8 | 6 | gemessen | Test ergänzen | 24 |
| `renderer/components/FileExplorer.vue` | Pfeilfunktion `watch(() => [store.revealPath, …], …)` | 118 | 72 | 0 % | 8 | 5 | gemessen | Test ergänzen | 24 |
| `renderer/components/FileExplorer.vue` | `pointed` | 203 | 132 | 0 % | 11 | 11 | gemessen | Test ergänzen | 24 |
| `renderer/components/FileExplorer.vue` | `moveCursor` | 244 | 30 | 0 % | 5 | 5 | gemessen | Test ergänzen | 24 |
| `renderer/components/FileExplorer.vue` | `typeAhead` | 265 | 56 | 0 % | 7 | 7 | gemessen | Test ergänzen | 24 |
| `renderer/components/FileExplorer.vue` | `isDeleteKey` | 289 | 90 | 0 % | 9 | 5 | gemessen | Test ergänzen | 24 |
| `renderer/components/FileExplorer.vue` | `navigate` | 295 | 240 | 0 % | 15 | 11 | gemessen | Test ergänzen | 24 |
| `renderer/components/FileExplorer.vue` | `beforeMove` | 317 | 30 | 0 % | 5 | 5 | gemessen | Test ergänzen | 24 |
| `renderer/components/FileExplorer.vue` | `keyUsed` | 335 | 42 | 0 % | 6 | 3 | gemessen | Test ergänzen | 24 |
| `renderer/components/FileExplorer.vue` | `otherKeyUsed` | 345 | 182 | 0 % | 13 | 13 | gemessen | Test ergänzen | 24 |
| `renderer/components/FilePreview.vue` | `canvasBanner` | 119 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 24 |
| `renderer/components/FilePreview.vue` | `received` | 157 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 24 |
| `renderer/components/FilePreview.vue` | `onKeydown` | 224 | 56 | 0 % | 7 | 5 | gemessen | Test ergänzen | 24 |
| `renderer/stores/editing.ts` | `confirmLeave` | 176 | 30,5 | 35,7 % | 9 | 11 | gemessen | Test ergänzen | 22 |
| `renderer/stores/explorer.ts` | `addFolder` | 36 | 90 | 0 % | 9 | 9 | gemessen | Test ergänzen | 22 |

### übriger Code (81)

| Datei | Funktion | Zeile | CRAP | Abdeckung | zykl. | kogn. | Coverage | Einordnung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `scripts/scratch-migration/mapping.mjs` | `ticketInfo` | 58 | 132 | 0 % | 11 | 9 | gemessen | Test ergänzen | 28 |
| `scripts/scratch-migration/rewrite.mjs` | `mapPath` | 55 | 132 | 0 % | 11 | 10 | gemessen | Test ergänzen | 28 |
| `scripts/scratch-migration/rewrite.mjs` | `rewriteLink` | 81 | 132 | 0 % | 11 | 11 | gemessen | Test ergänzen | 28 |
| `scripts/scratch-migration/rewrite.mjs` | `ticketLabel` | 100 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 28 |
| `scripts/scratch-migration/rewrite.mjs` | Pfeilfunktion Ersetzung der Pfade in Backticks | 111 | 56 | 0 % | 7 | 6 | gemessen | Test ergänzen | 28 |
| `scripts/scratch-migration/rewrite.mjs` | Pfeilfunktion Ersetzung der `Blocked by`-Zeile | 125 | 90 | 0 % | 9 | 13 | gemessen | Test ergänzen | 28 |
| `scripts/scratch-migration/rewrite.mjs` | Pfeilfunktion `text.replace(re, (all, prefix, feature, rest) => …)` | 165 | 90 | 0 % | 9 | 7 | gemessen | Test ergänzen | 28 |
| `scripts/scratch-migration/rewrite.mjs` | Pfeilfunktion `readdirSync(dir).flatMap(…)` | 210 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 28 |
| `src/main/adapters/claude-data/host-app.ts` | `readHostApp` | 22 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 27 |
| `src/main/adapters/platform/unix.ts` | Pfeilfunktion Rückruf in `runInLoginShell` | 278 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 27 |
| `src/main/attention-window.ts` | `updateDock` | 26 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 27 |
| `src/main/attention-window.ts` | `showAttention` | 47 | 56 | 0 % | 7 | 8 | gemessen | Test ergänzen | 27 |
| `src/main/claude-check.ts` | `checkClaude` | 46 | 56 | 0 % | 7 | 10 | gemessen | Test ergänzen | 27 |
| `src/main/ipc/routes/sessions.ts` | `resumeFrom` | 30 | 30 | 0 % | 5 | 5 | gemessen | Test ergänzen | 27 |
| `src/main/menu.ts` | `changeDiagnostics` | 51 | 90 | 0 % | 9 | 11 | gemessen | Test ergänzen | 27 |
| `src/main/open-environment.ts` | `openEnvironment` | 78 | 90 | 0 % | 9 | 9 | gemessen | Test ergänzen | 27 |
| `src/main/open-environment.ts` | `chooseEnvironment` | 115 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 27 |
| `src/main/quit.ts` | `mayQuit` | 104 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 27 |
| `src/main/sessions/index.ts` | `transcriptChanged` | 74 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 27 |
| `src/main/sessions/index.ts` | `push` | 239 | 90 | 0 % | 9 | 11 | gemessen | Test ergänzen | 27 |
| `src/main/sessions/session-list.ts` | `beganSince` | 70 | 42 | 0 % | 6 | 3 | gemessen | Test ergänzen | 27 |
| `src/main/sessions/session-list.ts` | Pfeilfunktion `activity.inBackground().flatMap(…)` | 83 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 27 |
| `src/main/window-notice.ts` | `showNotice` | 11 | 42 | 0 % | 6 | 6 | gemessen | Test ergänzen | 27 |
| `src/main/windows.ts` | `createWindow` | 56 | 30 | 0 % | 5 | 5 | gemessen | Test ergänzen | 27 |
| `renderer/components/EnvironmentView.vue` | `moveInRaster` | 189 | 90 | 0 % | 9 | 5 | gemessen | Test ergänzen | 30 |
| `renderer/components/EnvironmentView.vue` | `startsInTerminal` | 208 | 30 | 0 % | 5 | 1 | gemessen | Test ergänzen | 30 |
| `renderer/components/EnvironmentView.vue` | `goTo` | 278 | 72 | 0 % | 8 | 7 | gemessen | Test ergänzen | 30 |
| `renderer/components/EnvironmentView.vue` | `toggleSidebar` | 312 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 30 |
| `renderer/components/EnvironmentView.vue` | `onKeydown` | 334 | 56 | 0 % | 7 | 4 | gemessen | Test ergänzen | 30 |
| `renderer/components/EnvironmentView.vue` | `backToGrid` | 370 | 110 | 0 % | 10 | 6 | gemessen | Test ergänzen | 30 |
| `renderer/components/FileSearch.vue` | `received` | 100 | 90 | 0 % | 9 | 7 | gemessen | Test ergänzen | 31 |
| `renderer/components/FileSearch.vue` | `keydown` | 118 | 90 | 0 % | 9 | 10 | gemessen | Test ergänzen | 31 |
| `renderer/components/NewSessionDialog.vue` | `load` | 84 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 31 |
| `renderer/components/NewSessionDialog.vue` | `submit` | 140 | 132 | 0 % | 11 | 8 | gemessen | Test ergänzen | 31 |
| `renderer/components/NewSessionDialog.vue` | `keydown` | 155 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 31 |
| `renderer/components/ReadingView.vue` | `keepingPlace` | 60 | 72 | 0 % | 8 | 7 | gemessen | Test ergänzen | 30 |
| `renderer/components/ReadingView.vue` | Pfeilfunktion `job.texts.forEach(…)` | 115 | 56 | 0 % | 7 | 4 | gemessen | Test ergänzen | 30 |
| `renderer/components/ReadingView.vue` | `onKeydown` | 156 | 132 | 0 % | 11 | 7 | gemessen | Test ergänzen | 30 |
| `renderer/components/SessionSwitcher.vue` | `startsFresh` | 37 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 30 |
| `renderer/components/SessionSwitcher.vue` | `focusRow` | 80 | 42 | 0 % | 6 | 3 | gemessen | Test ergänzen | 30 |
| `renderer/components/SessionSwitcher.vue` | `navigate` | 113 | 72 | 0 % | 8 | 5 | gemessen | Test ergänzen | 30 |
| `renderer/components/SessionSwitcher.vue` | Pfeilfunktion `watch(groups, …)` | 165 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 30 |
| `renderer/components/SessionTile.vue` | Pfeilfunktion `watch([slot, …], …)` | 49 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 29 |
| `renderer/components/setup/SetupDialog.vue` | `load` | 45 | 90 | 0 % | 9 | 10 | gemessen | Test ergänzen | 31 |
| `renderer/components/setup/SetupDialog.vue` | `chooseLanguage` | 78 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 31 |
| `renderer/components/setup/SetupDialog.vue` | `submit` | 121 | 132 | 0 % | 11 | 10 | gemessen | Test ergänzen | 31 |
| `renderer/components/SplitDivider.vue` | `onKeydown` | 41 | 42 | 0 % | 6 | 6 | gemessen | Test ergänzen | 29 |
| `renderer/components/TerminalPane.vue` | `perform` | 181 | 72 | 0 % | 8 | 9 | gemessen | Test ergänzen | 29 |
| `renderer/components/TerminalPane.vue` | `keepRightButton` | 218 | 30 | 0 % | 5 | 2 | gemessen | Test ergänzen | 29 |
| `renderer/components/TerminalPane.vue` | `fit` | 233 | 42 | 0 % | 6 | 4 | gemessen | Test ergänzen | 29 |
| `renderer/components/TerminalPane.vue` | `calm` | 303 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 29 |
| `renderer/components/TerminalPane.vue` | `attach` | 316 | 110 | 0 % | 10 | 11 | gemessen | Test ergänzen | 29 |
| `renderer/components/TerminalPane.vue` | `activate` | 392 | 90 | 0 % | 9 | 7 | gemessen | Test ergänzen | 29 |
| `renderer/components/TerminalPane.vue` | `takes` | 412 | 30 | 0 % | 5 | 4 | gemessen | Test ergänzen | 29 |
| `renderer/components/TerminalPane.vue` | `drop` | 437 | 42 | 0 % | 6 | 5 | gemessen | Test ergänzen | 29 |
| `renderer/components/TerminalPane.vue` | Pfeilfunktion `onMounted(…)` | 448 | 30 | 0 % | 5 | 5 | gemessen | Test ergänzen | 29 |
| `renderer/stores/sessions.ts` | `follow` | 37 | 30 | 0 % | 5 | 5 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `zonesShown` | 234 | 30 | 0 % | 5 | 2 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `syncWithSessions` | 466 | 72 | 0 % | 8 | 8 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `followReading` | 485 | 90 | 0 % | 9 | 8 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `followSecondReading` | 502 | 156 | 0 % | 12 | 10 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `showFileBeside` | 595 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `openPicker` | 715 | 72 | 0 % | 8 | 4 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `openSessionAtEdge` | 740 | 56 | 0 % | 7 | 5 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `closeHalfNow` | 779 | 90 | 0 % | 9 | 10 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `switchSession` | 804 | 90 | 0 % | 9 | 8 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | Pfeilfunktion Rückruf an `open()` in `switchSession` | 812 | 30 | 0 % | 5 | 2 | gemessen | Test ergänzen | 25 |
| `renderer/stores/terminals.ts` | `showMenu` | 917 | 72 | 0 % | 8 | 7 | gemessen | Test ergänzen | 26 |
| `renderer/stores/terminals.ts` | `choose` | 934 | 30 | 0 % | 5 | 5 | gemessen | Test ergänzen | 26 |
| `renderer/stores/terminals.ts` | `startInBackground` | 1017 | 72 | 0 % | 8 | 7 | gemessen | Test ergänzen | 26 |
| `renderer/stores/terminals.ts` | `confirmNewSession` | 1043 | 42 | 0 % | 6 | 2 | gemessen | Test ergänzen | 26 |
| `renderer/stores/terminals.ts` | `changeTyped` | 1064 | 72 | 0 % | 8 | 9 | gemessen | Test ergänzen | 26 |
| `renderer/stores/terminals.ts` | `openDialogNow` | 1170 | 30 | 0 % | 5 | 3 | gemessen | Test ergänzen | 26 |
| `renderer/stores/terminals.ts` | `showProgress` | 1207 | 56 | 0 % | 7 | 7 | gemessen | Test ergänzen | 26 |
| `renderer/stores/terminals.ts` | Pfeilfunktion `api.terminal.onExit(…)` | 1243 | 38,9 | 13,3 % | 7 | 9 | gemessen | Test ergänzen | 26 |
| `renderer/terminal-screen.ts` | Pfeilfunktion Zeilen-Rückruf in `Array.from` | 15 | 56 | 0 % | 7 | 8 | gemessen | Test ergänzen | 25 |
| `tests/e2e/fixtures.mjs` | `seedFixtures` | 73 | 30 | geschätzt (none) | 5 | 7 | geschätzt | Test ergänzen | 28 |
| `tests/e2e/support/harness.mjs` | `waitUntil` | 220 | 56 | geschätzt (none) | 7 | 11 | geschätzt | Test ergänzen | 28 |
| `tests/e2e/support/harness.mjs` | `selector` | 412 | 182 | geschätzt (none) | 13 | 14 | geschätzt | Test ergänzen | 28 |
| `tests/fakes/platform.ts` | `runClaude` | 28 | 63,6 | geschätzt (partial) | 15 | 9 | geschätzt | Test ergänzen | 28 |
| `tests/lint/gebuendelte-pakete.test.ts` | `runtimeImports` | 31 | 43,1 | geschätzt (partial) | 12 | 15 | geschätzt | Test ergänzen | 28 |

### Ohne Einordnung (19)

| Datei | Funktion | Zeile | CRAP | Abdeckung | zykl. | kogn. | Coverage | Einordnung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `scripts/measure-pty-start.mjs` | Pfeilfunktion `term.onData(…)` | 62 | 30 | 0 % | 5 | 7 | gemessen | keine (Kommentar 17) | – |
| `scripts/measure-terminal.mjs` | `attach` | 89 | 110 | 0 % | 10 | 10 | gemessen | keine (Kommentar 17) | – |
| `scripts/smoke-win-package.mjs` | `evaluate` | 144 | 42 | 0 % | 6 | 2 | gemessen | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | Pfeilfunktion | 339 | 42 | geschätzt (none) | 6 | 7 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | `test("löscht über „Löschen …“ im Menü und eine...")` | 723 | 30 | geschätzt (none) | 5 | 4 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | Pfeilfunktion | 2319 | 30 | geschätzt (none) | 5 | 3 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | Pfeilfunktion | 2718 | 30 | geschätzt (none) | 5 | 5 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | Pfeilfunktion | 2770 | 30 | geschätzt (none) | 5 | 1 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | Pfeilfunktion | 3434 | 72 | geschätzt (none) | 8 | 6 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | `target` | 3586 | 30 | geschätzt (none) | 5 | 7 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | `test.describe("Datei aufs Terminal ziehen")` | 4827 | 42 | geschätzt (none) | 6 | 5 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | Pfeilfunktion | 4933 | 30 | geschätzt (none) | 5 | 8 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/minimap.e2e.mjs` | Pfeilfunktion | 5311 | 90 | geschätzt (none) | 9 | 6 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/real/start.e2e.mjs` | Pfeilfunktion | 22 | 30 | geschätzt (none) | 5 | 3 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/run.mjs` | `runStage` | 26 | 210 | geschätzt (none) | 14 | 8 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/support/harness.mjs` | Pfeilfunktion | 173 | 72 | geschätzt (none) | 8 | 5 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/support/harness.mjs` | `keys` | 272 | 42 | geschätzt (none) | 6 | 9 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/support/harness.mjs` | `minimapTest` | 480 | 30 | geschätzt (none) | 5 | 4 | geschätzt | keine (Kommentar 17) | – |
| `tests/e2e/support/harness.mjs` | `contents.on("console-message")` | 527 | 30 | geschätzt (none) | 5 | 3 | geschätzt | keine (Kommentar 17) | – |
