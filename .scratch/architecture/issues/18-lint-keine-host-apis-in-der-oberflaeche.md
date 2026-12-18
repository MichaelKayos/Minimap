---
stage: verify
---

# 18: Lint: keine Host-APIs in der Oberfläche

**Früher:** `technik/50`

**What to build:** ESLint verbietet in `src/renderer/**` die Host-APIs, die an Electron oder Chromium vorbei gehen: `window.open`, `window.confirm`, `navigator.clipboard`, `process.platform`, Importe von `electron` und `node:*` sowie Node-Globals.

**Type:** task

**Blocked by:** 15, 16, 17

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

- [x] Ein Lint-Test gibt je verbotener Nutzung ein Beispiel und erwartet den Fehler, auch für `process.platform` im Renderer.
- [x] `npm run lint` ohne neue Ausnahmen in `eslint-suppressions.json`.
- [x] `npm run check` grün.

## Comments

- Der Renderer-Block ist aufgeteilt: ein Block für `no-restricted-globals`/`no-restricted-imports` (ohne Tests), je ein Block für `no-restricted-properties` (mit und ohne `window.minimap` im API-Zugang `src/renderer/src/app`); jeder wiederholt `process.platform`. Die Imports wiederholen die Grenzen zu ClaudeData und Plattform-Objekt, weil sie sonst für den Renderer wegfielen (derselbe Ersetzungsfehler).
- Node-Globals: `globals.node` wird für die Oberfläche (ohne Tests) mit `off` abgeschaltet (nur Namen, die `globals.browser` nicht kennt). Weil `no-undef` für `.ts` ausgeschaltet ist, verbietet zusätzlich `no-restricted-globals` `process`, `Buffer`, `require`, `module`, `__dirname`, `__filename`, `global`, `setImmediate`, `clearImmediate`.
- Über das Ticket hinaus, gleiche Lücke: das bloße `open()` und `confirm()` (sie sind `window.open`/`window.confirm`) verbietet ebenfalls `no-restricted-globals`. Importe: `electron`, `electron/*`, `node:*`; Node-Module ohne `node:`-Vorsilbe sind nicht gesperrt.
- Tests der Oberfläche (`*.test.ts`, `tests/**`) sind ausgenommen, wie bei den anderen Grenzen.
- `npm run lint` fand keine Verstöße im Bestand; `eslint-suppressions.json` ist unverändert.
