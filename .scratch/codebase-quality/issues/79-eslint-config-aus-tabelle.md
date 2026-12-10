# 79: `eslint.config.js` aus einer Tabelle, unter 450 Zeilen

**What to build:** eslint.config.js aus einer Tabelle, unter 450 Zeilen.

**Type:** task

**Blocked by:** [technik/174](../../technik/issues/174-besitz-primitiv-und-window-part.md), [codebase-quality/78](78-sperrliste-alte-ergebnisformen.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.7, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Entscheidung vom 10. Dezember 2026; codebase-quality/75. **Was:** Die Blöcke nach `export default tseslint.config(` entstehen aus einer Tabelle (Ort, Regeln, Ausnahmen für Tests), so wie heute schon `placeBlocks` aus `allowedModules` und `allowedCalls`. Danach unter 450 Zeilen, ohne eine Regel zu verlieren. Erst nach 3.2 (neue Regel für `WindowPart`) und 3.6 (neuer Lint-Test).

## Abnahmekriterien

- [ ] `eslint.config.js` unter 450 Zeilen.
- [ ] Für mindestens zehn Dateien aus allen Zonen ist `npx eslint --print-config <datei>` vorher und nachher gleich, bis auf die Reihenfolge (Liste und Vergleich im Ticket).
- [ ] Alle Lint-Tests (`npx vitest run --project lint`) laufen ohne inhaltliche Änderung grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
