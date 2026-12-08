# 50: Lint: keine Host-APIs in der Oberfläche

**What to build:** ESLint verbietet in `src/renderer/**` die Host-APIs, die an Electron oder Chromium vorbei gehen: `window.open`, `window.confirm`, `navigator.clipboard`, `process.platform`, Importe von `electron` und `node:*` sowie Node-Globals.

**Type:** task

**Blocked by:** 47, 48, 49

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A11. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Fehler von heute beheben: Der Renderer-Block für `no-restricted-properties` in `eslint.config.js` ersetzt für diese Dateien die Regel zu `process.platform` aus dem allgemeinen Block (Flat Config ersetzt die Optionen einer Regel). Alle Einschränkungen für den Renderer stehen danach in einem Block.
- `no-restricted-imports` für `electron` und `node:*` in `src/renderer/**`.
- `globals.node` gilt nicht mehr für den Renderer.

## Dateien

- `eslint.config.js`
- `tests/lint/grenzen.test.ts`

## Risiken

- Der ESLint-Test braucht Aufwärmzeit; die vorhandene Zeitgrenze in `grenzen.test.ts` beachten.

## Abnahmekriterien

- [ ] Ein Lint-Test gibt je verbotener Nutzung ein Beispiel und erwartet den Fehler, auch für `process.platform` im Renderer.
- [ ] `npm run lint` ohne neue Ausnahmen in `eslint-suppressions.json`.
- [ ] `npm run check` grün.

## Comments
