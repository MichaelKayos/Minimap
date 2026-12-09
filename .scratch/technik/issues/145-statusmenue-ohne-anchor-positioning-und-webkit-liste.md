---
stage: verify
---
# 145: Statusmenü ohne Anchor Positioning; WebKit-Liste und Build-Ziel

**What to build:** `86` gab dem Farbwähler einen Weg ohne CSS Anchor Positioning. Das Statusmenü eines Tickets nutzt `anchor()` und `position-try-fallbacks` weiter ohne Ersatz. Dazu ist die Liste dessen, was unter WebKit zu prüfen ist, überholt, und der Build hat kein ausdrückliches Ziel.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 4.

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
- 2026-12-09, umgesetzt (Claude Sonnet 5.5). Geprüft: `VITEST_MAX_WORKERS=1 npm run check` grün (440 Testdateien; fallow berichtet nur, `codebase-quality/06`), `npm run test:web` 10 von 10 in Chromium und Playwright-WebKit, `npm run quality:change -- --base feature/fundament`: "No introduced issues in 8 changed files".
- Abweichungen vom Entwurf: Der gemeinsame Helfer ist `src/renderer/src/anchor-placement.ts` (`placeWithoutAnchor(box, anker, { align, inset })`); `ConfigColorPicker.vue` nutzt ihn mit `align: 'end'` (Verhalten unverändert, seine Tests liefen ohne Änderung), `TicketStatusMenu.vue` mit `align: 'start', inset: 6`. Der Rückfall klemmt das Menü zusätzlich ins Fenster (links 0, rechts Fensterbreite minus Menübreite), weil `position-try-fallbacks` fehlt. Die Zeilennummern im Entwurf waren veraltet; die Datei liegt unter `components/workflow/ConfigColorPicker.vue`.
- Lint-Prüfung: `tests/lint/anker-mit-rueckfall.test.ts` verlangt, dass jede Datei unter `src/renderer/src` mit `anchor(` oder `anchor-name` `placeWithoutAnchor` aufruft. Das ist eine Textprüfung je Datei, kein Beweis, dass jeder Anker einzeln einen Rückfall hat.
- Rauchtest (`tests/web/smoke.web.mjs`, "Statusmenü eines Tickets"): Er öffnet im Board das Ticket, dann das Statusmenü, und prüft die Lage unter (oder bei knappem Platz über) dem Knopf, im Fenster und waagerecht am Knopf. Offen: ob Playwright-WebKit hier `anchor-name` kennt, wurde nicht gemessen; der Test trifft beide Wege. Playwright-WebKit unter Linux ist weder Safari noch WKWebView auf macOS; dort ist nichts geprüft.
- Abschnitt F in `docs/review/tauri-readiness.md` führt die neue Liste (Anker, `popover="auto"`, `scrollbar-color`, `text-wrap: pretty`, `inert`, `dvh`, `overflow: clip`, `-webkit-app-region`, `structuredClone`) und das Build-Ziel; die Aussage zu `build.target` bleibt "erst, wenn das kleinste WebKit feststeht". `electron.vite.config.ts` ist unverändert.
- Nebenbefund, nicht angefasst: `quality:change` meldet `ConfigColorPicker.vue:181` (css-selector-complexity) als geerbte Altlast.
