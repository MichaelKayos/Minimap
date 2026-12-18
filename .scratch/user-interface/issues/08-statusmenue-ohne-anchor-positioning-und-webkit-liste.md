---
stage: verify
---
# 08: Statusmenü ohne Anchor Positioning; WebKit-Liste und Build-Ziel

**Früher:** `technik/145`

**What to build:** `01` gab dem Farbwähler einen Weg ohne CSS Anchor Positioning. Das Statusmenü eines Tickets nutzt `anchor()` und `position-try-fallbacks` weiter ohne Ersatz. Dazu ist die Liste dessen, was unter WebKit zu prüfen ist, überholt, und der Build hat kein ausdrückliches Ziel.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 4.

## Entwurf

- `src/renderer/src/components/workflow/TicketStatusMenu.vue:89,99,179-183`: derselbe Weg wie in `ConfigColorPicker.vue:29-45`, als gemeinsamer Helfer.
- Für die Liste in `docs/review/tauri-readiness.md`, Abschnitt F: `popover="auto"` (`ConfigColorPicker.vue:88`), `scrollbar-color` (`App.vue:150`), `text-wrap: pretty` (`ReadingView.vue:380`), `inert`, `dvh`, `overflow: clip`, `-webkit-app-region` (12 Stellen, `TitleBar.vue:175`), `structuredClone` (3 Stellen).
- `tests/web/smoke.web.mjs` in WebKit öffnet das Board und das Statusmenü.
- Build-Ziel: `electron.vite.config.ts` hat kein `build.target`; electron-vite leitet `chrome<N>` aus Electron ab. Ein ausdrückliches Ziel erst, wenn das kleinste WebKit feststeht; bis dahin die Stelle im Review vermerken. `lib: ES2023` in `tsconfig.web.json` bleibt die Grenze für JS-APIs.

## Abnahmekriterien

- [x] Das Statusmenü steht in Playwright-WebKit am Knopf (Rauchtest).
- [x] Kein `anchor(` und kein `anchor-name` ohne Ersatzweg in `src/renderer` (Lint-Test oder Prüfung im Rauchtest).
- [x] Abschnitt F des Reviews nennt die neue Liste.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
- 2026-12-09, umgesetzt (Claude Sonnet 5.5). Geprüft: `VITEST_MAX_WORKERS=1 npm run check` grün (440 Testdateien; fallow berichtet nur, `quality/13`), `npm run test:web` 10 von 10 in Chromium und Playwright-WebKit, `npm run quality:change -- --base feature/fundament`: "No introduced issues in 8 changed files".
- Abweichungen vom Entwurf: Der gemeinsame Helfer ist `src/renderer/src/anchor-placement.ts` (`placeWithoutAnchor(box, anker, { align, inset })`); `ConfigColorPicker.vue` nutzt ihn mit `align: 'end'` (Verhalten unverändert, seine Tests liefen ohne Änderung), `TicketStatusMenu.vue` mit `align: 'start', inset: 6`. Der Rückfall klemmt das Menü zusätzlich ins Fenster (links 0, rechts Fensterbreite minus Menübreite), weil `position-try-fallbacks` fehlt. Die Zeilennummern im Entwurf waren veraltet; die Datei liegt unter `components/workflow/ConfigColorPicker.vue`.
- Lint-Prüfung: `tests/lint/anker-mit-rueckfall.test.ts` verlangt, dass jede Datei unter `src/renderer/src` mit `anchor(` oder `anchor-name` `placeWithoutAnchor` aufruft. Das ist eine Textprüfung je Datei, kein Beweis, dass jeder Anker einzeln einen Rückfall hat.
- Rauchtest (`tests/web/smoke.web.mjs`, "Statusmenü eines Tickets"): Er öffnet im Board das Ticket, dann das Statusmenü, und prüft die Lage unter (oder bei knappem Platz über) dem Knopf, im Fenster und waagerecht am Knopf. Offen: ob Playwright-WebKit hier `anchor-name` kennt, wurde nicht gemessen; der Test trifft beide Wege. Playwright-WebKit unter Linux ist weder Safari noch WKWebView auf macOS; dort ist nichts geprüft.
- Abschnitt F in `docs/review/tauri-readiness.md` führt die neue Liste (Anker, `popover="auto"`, `scrollbar-color`, `text-wrap: pretty`, `inert`, `dvh`, `overflow: clip`, `-webkit-app-region`, `structuredClone`) und das Build-Ziel; die Aussage zu `build.target` bleibt "erst, wenn das kleinste WebKit feststeht". `electron.vite.config.ts` ist unverändert.
- Nebenbefund, nicht angefasst: `quality:change` meldet `ConfigColorPicker.vue:181` (css-selector-complexity) als geerbte Altlast.
- 2026-12-09, Review: zurück in den Bau. Geprüft: Helfer `anchor-placement.ts` von Statusmenü und Farbwähler genutzt, Farbwähler unverändert (seine Rückfall-Tests grün), Klappen und Klemmen in `anchor-placement.test.ts` abgedeckt; `npx vitest run tests/unit/renderer/src/anchor-placement.test.ts tests/unit/renderer/src/components/workflow tests/lint/anker-mit-rueckfall.test.ts` grün (65 Dateien, 616 Tests); `npm run test:web` 10 von 10 (Chromium, WebKit 27.2). Offen:
  - Lint-Test zu schwach (Kriterium 2): Er prüft nur, ob der Text `placeWithoutAnchor` in der Datei vorkommt. Mutation: Aufruf und Import in `TicketStatusMenu.vue` entfernt, der Test bleibt grün, weil der Kommentar in Zeile 27 das Wort enthält. Er muss einen Aufruf verlangen (mindestens `placeWithoutAnchor(`, Kommentare ausgenommen). `position-anchor`/`position-area` allein fängt er nicht (Mutation mit `position-anchor: --x; position-area: bottom` blieb grün); mit aufnehmen.
  - Abschnitt F (Kriterium 3) nennt einen Test, den es nicht gibt: `tests/unit/renderer/src/anchor-rule.test.ts`; richtig ist `tests/lint/anker-mit-rueckfall.test.ts`. Ebenso falsch im Kopfkommentar von `src/renderer/src/anchor-placement.ts`: `tests/unit/renderer/anchor-placement-rule.test.ts`. Die Fundstellen der Liste sind unvollständig: `inert`, `overflow: clip` und `scrollbar-color` stehen auch in `EnvironmentView.vue`; entweder ergänzen oder als Beispiele kennzeichnen.
  - Hinweis zum Rauchtest (Kriterium 1 hält): Playwright-WebKit 27.2 kennt `anchor-name` (`CSS.supports('anchor-name', '--a')` ist true), der Rauchtest trifft also in WebKit den CSS-Weg, nicht den Rückfall. Den Rückfall in einer echten Engine prüft nur, wer `CSS.supports` für `anchor-name` per `page.addInitScript` auf false setzt (Inline-px schlagen dann das Stylesheet); empfohlen, und Abschnitt F soll nicht nahelegen, der Rückfall sei in WebKit geprüft.
- 2026-12-09, Nacharbeit (Claude Sonnet 5.5): Lint-Test verlangt jetzt einen echten Aufruf `placeWithoutAnchor(` außerhalb von Kommentaren und erfasst auch `position-anchor` und `position-area`; ein zweiter Fall im Test belegt, dass Kommentar-Treffer und `position-anchor` allein durchfallen. Mutation geprüft: Aufruf in `TicketStatusMenu.vue` auskommentiert, der Test schlägt fehl; Datei mit nur `position-anchor`/`position-area`, der Test schlägt fehl; beides zurückgenommen. Abschnitt F nennt den richtigen Test (`tests/lint/anker-mit-rueckfall.test.ts`), ebenso der Kopfkommentar von `anchor-placement.ts`; die Fundstellen von `inert`, `overflow: clip` und `scrollbar-color` enthalten jetzt `EnvironmentView.vue`. Der Rauchtest überschreibt per `page.addInitScript` `CSS.supports` für Anker-Eigenschaften auf false (und prüft das), so dass in WebKit der Rückfall läuft; Abschnitt F sagt, dass das nur Playwright-WebKit unter Linux belegt. Geprüft: `VITEST_MAX_WORKERS=1 npm run check` grün, `npm run test:web` 10 von 10 (Chromium, WebKit), `npm run quality:change -- --base feature/fundament`: "No introduced issues in 4 changed files".
- 2026-12-09, Review: resolved. Geprüft an 14d9600: `tests/lint/anker-mit-rueckfall.test.ts` entfernt Kommentare und verlangt `placeWithoutAnchor(` für Dateien mit `anchor(`, `anchor-name`, `position-anchor` oder `position-area`; grün auf dem Stand (Treffer nur `TicketStatusMenu.vue` und `ConfigColorPicker.vue`, kein Fehlalarm). Mutationen: Aufruf in `TicketStatusMenu.vue:42` auskommentiert, der Test schlägt mit dieser Datei fehl; neue Datei nur mit `position-anchor: --x; position-area: bottom`, der Test schlägt mit ihr fehl; beides zurückgenommen. Der Rauchtest überschreibt `CSS.supports` für Anker-Eigenschaften per `page.addInitScript` und prüft `CSS.supports('anchor-name', '--a') === false`, WebKit läuft also den Rückfall; `npm run test:web` 10 von 10, "Statusmenü eines Tickets steht am Knopf, Rückfall erzwungen" grün in Chromium und WebKit. Abschnitt F nennt den richtigen Test, beschränkt die Aussage ehrlich auf Playwright-WebKit unter Linux; die Fundstellen stimmen mit `grep` über `src/renderer` überein (`popover`, `scrollbar-color`, `text-wrap: pretty`, `inert`, `dvh`, `overflow: clip`, `position-try-fallbacks`, 12 Zeilen `-webkit-app-region` in 11 Dateien, 3 × `structuredClone`). Der Kopfkommentar von `anchor-placement.ts` nennt den richtigen Test. Keine neuen Unterdrückungen, kein Test abgeschwächt, nichts außerhalb des Umfangs. `npm run check` und E2E laufen beim Koordinator am Wellenende.
