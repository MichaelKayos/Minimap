---
stage: verify
---
# 13: Keine festen Inline-Stile in der Oberfläche

**Früher:** `codebase-quality/87`

**What to build:** Eine Zeile in `allowedCalls` (`eslint.config.js`), die feste Inline-Stile in `src/renderer/src` meldet, nach dem Vorbild von `no-static-styles-assignment` aus `eslint-plugin-obsidianmd`, ohne das Plugin.

**Type:** task

**Status:** ready-for-agent

Bezug: Entscheidung vom 10. Dezember 2026 (Prüfung von `eslint-plugin-obsidianmd` 0.6.0 während Welle 4 der [Politur](../../architecture/specs/politur.md)). Das Plugin selbst kommt nicht dazu: Von 44 Regeln zielen fast alle auf die Obsidian-API, und es zieht `eslint-plugin-import`, `@microsoft/eslint-plugin-sdl` und `no-unsanitized` mit.

## Entwurf

Gemeldet wird eine Zuweisung eines festen Werts (Literal oder Template ohne Ausdruck) an `<x>.style.<prop>`, an `<x>.style.cssText`, `style.setProperty('<prop>', '<fest>')` außer Custom Properties (`--name`) und `setAttribute('style', …)`. Erlaubt bleiben berechnete Werte (`` `${y}px` ``), das Leeren (`''`, `null`) und Custom Properties. Feste Werte gehören in eine Klasse unter `src/renderer/src/styles/` oder in die Komponente. Stand 10.12.: ein Treffer, `terminal/anchor-placement.ts:41` (`box.style.margin = '0'`).

## Abnahmekriterien

- [x] `npm run lint` meldet einen festen Inline-Stil in `src/renderer/src` als Fehler; berechnete Werte, Leeren und Custom Properties nicht (Lint-Test unter `tests/lint/`).
- [x] Der Treffer in `anchor-placement.ts` ist durch eine Klasse ersetzt.
- [x] `eslint.config.js` wächst nur um die Tabellenzeile.

## Comments

- 2026-12-10, angelegt (Koordinator).
- 2026-12-10, in den Plan Politur aufgenommen als Paket 5.13 (Welle 5).
- 2026-12-10, umgesetzt (Paket 5.13): Zeile `staticStyle` in `allowedCalls` (`eslint.config.js`, nur diese Tabellenzeile) meldet in `src/renderer/src` feste Werte an `<x>.style.<prop>` und `setAttribute('style', …)` sowie `setProperty('<prop>', '<fest>')`; berechnete Werte, `''`, `null` und `--custom` bleiben erlaubt. Test: `tests/lint/feste-inline-stile.test.ts` (14 Fälle, grün). Der Treffer `anchor-placement.ts` setzt jetzt die Klasse `anchor-fallback` (`styles/utilities.css`, `margin: 0 !important`, weil die Komponenten-Stile gleich gewichtet einen eigenen `margin` setzen). Unit-Test `anchor-placement` angepasst und grün. Geprüft: `typecheck`, `eslint src/renderer/src` (0 Fehler; `max-lines`-Warnungen unverändert), Lint-Tests anker-mit-rueckfall, luecken-der-regeln, gestaltung. Nicht geprüft: vollständiges `npm run lint` (wegen Speicher abgebrochen), `npm run check`, E2E (das Verhalten im Browser ohne Anchor Positioning ist nur über den Unit-Test belegt; Chromium kennt Anchor Positioning, dort läuft der Rückfall nie).
- 2026-12-10, Koordinator, Abschluss Welle 5: alle Kriterien erfüllt; nach dem Review meldet die Regel Templates mit mehreren Ausdrücken nicht mehr (Lint-Test ergänzt), und sie gilt für `src/renderer/**` (mit eigenem Ort griff eine Zeile fälschlich in App.vue). In die Prüfspalte.
- 2026-12-10, Entscheidung im Gespräch nach Welle 5: `.anchor-fallback` mit `margin: 0 !important` bleibt so (der Stil-Hinweis von fallow ist bekannt und angenommen); kein Ticket.
