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

- [ ] Das Statusmenü steht in Playwright-WebKit am Knopf (Rauchtest).
- [ ] Kein `anchor(` und kein `anchor-name` ohne Ersatzweg in `src/renderer` (Lint-Test oder Prüfung im Rauchtest).
- [ ] Abschnitt F des Reviews nennt die neue Liste.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
