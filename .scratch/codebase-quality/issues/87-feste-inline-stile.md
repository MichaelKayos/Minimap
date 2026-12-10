# 87: Keine festen Inline-Stile in der Oberfläche

**What to build:** Eine Zeile in `allowedCalls` (`eslint.config.js`), die feste Inline-Stile in `src/renderer/src` meldet, nach dem Vorbild von `no-static-styles-assignment` aus `eslint-plugin-obsidianmd`, ohne das Plugin.

**Type:** task

**Status:** ready-for-agent

Bezug: Entscheidung vom 10. Dezember 2026 (Prüfung von `eslint-plugin-obsidianmd` 0.6.0 während Welle 4 der [Politur](../../technik/specs/politur.md)). Das Plugin selbst kommt nicht dazu: Von 44 Regeln zielen fast alle auf die Obsidian-API, und es zieht `eslint-plugin-import`, `@microsoft/eslint-plugin-sdl` und `no-unsanitized` mit.

## Entwurf

Gemeldet wird eine Zuweisung eines festen Werts (Literal oder Template ohne Ausdruck) an `<x>.style.<prop>`, an `<x>.style.cssText`, `style.setProperty('<prop>', '<fest>')` außer Custom Properties (`--name`) und `setAttribute('style', …)`. Erlaubt bleiben berechnete Werte (`` `${y}px` ``), das Leeren (`''`, `null`) und Custom Properties. Feste Werte gehören in eine Klasse unter `src/renderer/src/styles/` oder in die Komponente. Stand 10.12.: ein Treffer, `terminal/anchor-placement.ts:41` (`box.style.margin = '0'`).

## Abnahmekriterien

- [ ] `npm run lint` meldet einen festen Inline-Stil in `src/renderer/src` als Fehler; berechnete Werte, Leeren und Custom Properties nicht (Lint-Test unter `tests/lint/`).
- [ ] Der Treffer in `anchor-placement.ts` ist durch eine Klasse ersetzt.
- [ ] `eslint.config.js` wächst nur um die Tabellenzeile.

## Comments

- 2026-12-10, angelegt (Koordinator).
- 2026-12-10, in den Plan Politur aufgenommen als Paket 5.13 (Welle 5).
