---
stage: verify
---
# 109: Ordnerregel der Oberfläche aufschreiben und anwenden

**Früher:** `codebase-quality/80`

**What to build:** Ordnerregel der Oberfläche aufschreiben und anwenden.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 3.8, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.10; Review 6, 7; „Stand nach Welle 0“ (reine Module importieren Composables). **Was:** Die Regel in `docs/architecture.md`: was in `components/<bereich>/`, `stores/`, `composables/` und den Ordnern für reine Module liegt. Anwenden: die 22 reinen `.ts`-Dateien aus `components/workflow/` nach `workflow/`, die eine aus `components/setup/` ebenso; `components/ui/` für Bausteine (`AppIcon`, `LoadingNotice`, `ErrorDetails`, `ContextMenu`, `ModalDialog`); `start/` teilen; `ReadingView` und Vorschau dorthin, wo ihre Logik liegt; `shell/` nach Aufgabe. Reine Module importieren keine Composables mehr, oder die Regel sagt, warum sie es dürfen. Tests ziehen gespiegelt mit.

## Abnahmekriterien

- [x] Ein Unteragent ohne Vorwissen ordnet zehn genannte Dateien nur nach der Regel dem richtigen Ordner zu.
- [x] Reine Module unter `components/`: null; fallow und ESLint prüfen die Schichten nach demselben Modell.
- [x] Reine Umzüge: kein Verhalten geändert, ein Commit je Schritt; `npm run budget` unverändert.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, umgesetzt (Agent, Paket 3.8), sieben Commits auf `pol/codebase-quality-80`; nichts abgehakt, die Prüfung je Welle steht aus.

  **Änderung, ein Commit je Schritt:**
  1. `5802bc63` Die 21 reinen `.ts` aus `components/workflow/` nach `workflow/` (`BoardRules.ts` heißt dort `board-rules.ts`); `ticket-next-step.ts` braucht `vue` und Stores, ist ein Composable und heißt `composables/use-ticket-next-step.ts`. Zwei reine Module kannten den Store nur als Typ: `TemplateChoice` steht jetzt in `workflow/template-picker.ts`, `PendingChange` in `workflow/ticket-view.ts`; der Store importiert sie von dort.
  2. `ef3d3f68` `start/` geteilt: `setup-state.ts` und `plan-groups.ts` (die eine `.ts` aus `components/setup/`) nach `setup/`, `start-steps.ts` nach `sessions/`, mit ihm `StartSteps.vue` nach `components/sessions/`. In `start/` bleibt die Startseite.
  3. `4a580359` `components/ui/`: `AppIcon`, `LoadingNotice`, `ErrorDetails`, `ContextMenu` (aus `frame/`), `ModalDialog` (aus `dialogs/`).
  4. `ff158401` Komponenten zu ihrer Logik: `ReadingView.vue` mit `reading.ts` (aus `preview/`) und `message-markdown.ts` (aus `shell/`) nach `sessions/`; `MarkedText.vue` nach `components/sessions/`; Vorschau (`FilePreview*.vue`, `MarkdownView.vue`) nach `components/preview/`; `FileSearch.vue`, `FolderSearch.vue` nach `components/search/`.
  5. `a03bdf47` `shell/` nach Aufgabe: der Rahmen des Fensters heißt `frame/` (wie `components/frame/`), `dialog-preset.ts` und `raster-tiles.ts` nach `sessions/`, `menus/` (Menüs, Kürzel), `errors/` (lesbarer Fehler, Meldung ins Protokoll), `util/` (`format`, `latest`, `performance`). `shell/` gibt es nicht mehr.
  6. `133d78b3` Reine Module importieren aus `composables/` nur noch die Sprache: `CanvasNotice` und `CanvasMode` stehen in `canvas/notice.ts`; `editor-session.ts` baut auf dem reaktiven Modell aus `use-edit-model.ts` und heißt `composables/use-editor-session.ts`.
  7. (dieser Commit) Regel „Ordnerregel der Oberfläche“ in `docs/architecture.md`; Rezepte `feld-am-ticket.md` und `dialog.md` angepasst. fallow: Zone `renderer-language` (nur `use-i18n.ts`), reine Module dürfen keine anderen Composables mehr; Komponente ist nur `components/**/*.vue`. ESLint `allowedModules.vue`: erlaubt `components/**/*.vue` statt `components/**`, ein `.ts` unter `components/` gilt so wie bei fallow als reines Modul. Lint-Tests: `richtungen.test.ts` (reines Modul → Composable verboten, → Sprache erlaubt; `.ts` unter `components/` → Store verboten; Sprache → Store verboten), `schichten-der-oberflaeche.test.ts` (`.ts` unter `components/` darf kein `vue`), `fenster-tasten.test.ts` (Probe `workflow/probe.ts` statt `components/workflow/probe.ts`). Den Pfad der Sprache liest `tests/lint/proben.ts` aus `.fallowrc.jsonc`, damit der Lint-Test keine echte Datei nennt (quality/33).

  Tests ziehen gespiegelt mit; nur die relativen Pfade geändert, kein Alias (der kommt mit 3.9). Pfadnennungen in Kommentaren, `GLOSSARY.md` und `docs/howto/` nachgezogen; Review und alte Pläne unter `docs/` blieben, wie sie sind.

  **Zahlen vorher → nachher:**
  - Reine `.ts` unter `components/`: 23 → 0 (`find src/renderer/src/components -name '*.ts'`).
  - Reine Module, die ein Composable importieren: 11 Importe, davon 3 nicht die Sprache (`canvas/notice.ts`, `preview/file-view.ts`, `preview/editor-session.ts`) → nur noch die Sprache (8 Importe von `use-i18n.ts`), als Regel.
  - `shell/`: 19 Dateien → aufgeteilt (`frame/` 9, `sessions/` +3 mit `message-markdown`, `menus/` 3, `errors/` 2, `util/` 3).
  - Testdateien unter `tests/unit/`: 485 → 485.
  - `eslint.config.js`: 494 → 495 Zeilen (eine Zeile Kommentar mehr; 3.7 zieht ohnehin unter 450).
  - Build: `npm run budget` grün. Eager-Bytes des Einstiegs (Bericht `entry-report-index.json`): 1.773.031 (Basis `2ac1b494`, im selben Rechner gebaut) → 1.772.693. Gebaute Dateien einzeln verglichen: 308 von 309 gleich, wenn man Pfadkommentare und die aus dem Pfad abgeleiteten Kennungen für scoped CSS (`data-v-…`, Namen von `@keyframes`) gleichsetzt; die eine übrige (`index.css`) ist danach ebenso gleich. Der Unterschied in Bytes kommt nur aus diesen Pfaden, kein Verhalten geändert.

  **Kriterien:**
  - Unteragent ohne Vorwissen: erfüllt. Ein frischer Agent (`sonnet`, `general-purpose`) bekam nur den Abschnitt der Regel und zehn Dateinamen mit Beschreibung, ohne Ordner, las nichts und führte nichts aus. Zuordnung → richtig: `ticket-state.ts` → `workflow/` ✓, `use-ticket-next-step.ts` → `composables/` ✓, `AppIcon.vue` → `components/ui/` ✓, `plan-groups.ts` → `setup/` ✓, `start-steps.ts` → `sessions/` ✓, `ReadingView.vue` → `components/sessions/` ✓, `FilePreview.vue` → `components/preview/` ✓, `readable-error.ts` → `errors/` ✓, `view-history.ts` → `frame/` ✓, `menu-keyboard.ts` → `menus/` ✓; 10 von 10. Er nannte drei Stellen als nicht ganz eindeutig: `ticket-state.ts` (`workflow/` oder `src/shared/`), `start-steps.ts` (Name gegen Bereich `start`), `FilePreview.vue` (`preview` oder `canvas`). Die erste Zeile habe ich danach geschärft (`src/shared/` nur für Entscheidungen über die Daten selbst; was die Oberfläche anzeigt oder anbietet, bleibt im Bereich). Die geschärfte Fassung ist nicht noch einmal geprobt.
  - Reine Module unter `components/`: null (siehe oben); fallow und ESLint nach demselben Modell: Komponente nur `components/**/*.vue`, alles übrige TypeScript außer `stores/`, `composables/` und Einstieg ist reines Modul; Belege `tests/lint/richtungen.test.ts`, `tests/lint/schichten-der-oberflaeche.test.ts`. Erfüllt.
  - Reine Umzüge, ein Commit je Schritt, `npm run budget` unverändert: sieben Commits; verschoben wurden Dateien und vier Typdeklarationen (`TemplateChoice`, `PendingChange`, `CanvasNotice`, `CanvasMode`), sonst nur Importe, Pfade in Kommentaren und zwei Kommentarsätze. Build bis auf Pfade gleich (siehe oben). Erfüllt.

  **Geprüft:** `npm run typecheck`; oxlint; ESLint über `src/renderer`, `tests/unit/renderer`, `tests/lint`, `eslint.config.js` (alle ohne Befund); `npx vitest run --project node --project dom --project ssr tests/unit/renderer tests/unit/scripts` (265 Dateien, 2689 Tests grün, vor dem letzten Schritt); `npx vitest run --project lint` (18 Dateien, 246 Tests grün); `npm run build`, `npm run budget`; `npm run quality:change -- --base feature/fundament` (kein neuer Befund, beide Läufe); `npm run format:check`.
  **Nicht geprüft:** `npm run check`, voller `npm test` mit Abdeckung, E2E (Regeln der Welle). `npm run lint` als Ganzes wurde zweimal vom System beendet (Speicher, andere Agenten liefen); ESLint lief darum in Teilen über die geänderten Ordner, siehe oben.

  **Abweichungen vom Plan:** Über den Plan hinaus verschoben, weil die Regel es so verlangt: `MarkedText.vue`, `FileSearch.vue`, `FolderSearch.vue`, `StartSteps.vue` und die Logik von `ReadingView` (`reading.ts`, `message-markdown.ts`) in den Bereich ihrer Logik; `editor-session.ts` nach `composables/`, weil es reaktiv ist. Der Rest von `shell/` heißt `frame/`, damit Komponenten und Logik eines Bereichs gleich heißen. Die Sprache bleibt ein Composable, das reine Module importieren dürfen; die Regel sagt warum, eine eigene Zone prüft es. ADR 0010 sagt „Module neben der Komponente“; die Regel ersetzt das durch „im Ordner des Bereichs“; die ADR selbst ist unverändert.
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Alle Kriterien erfüllt, in die Prüfspalte.
