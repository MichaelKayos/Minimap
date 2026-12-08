# 124: Keine `provide…`- und `init…`-Setter mehr

**What to build:** Acht Setter müssen beim Start in fester Reihenfolge laufen, und 41 Deklarationen von `let`, `Map` und `Set` auf Modulebene in 27 Dateien halten Zustand des Hauptprozesses. Der Zusammenbau reicht stattdessen Objekte weiter.

**Type:** task

**Blocked by:** 123, 110

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Die Setter: `setWindowHost`, `initAppFiles`, `provideAppData`, `logToFolder`, `providePages`, `provideSystemHost`, `initSessions`, `setClaudeReady` (`compose.ts:78,87-99,104`).
- Jeder wird zu einem Objekt, das `compose` anlegt und übergibt: `appFiles`, `appData`, `logger`, `pages` (für `broadcast`), `systemHost`, `sessions`, `claudeReady`.
- Zustand auf Modulebene zieht in diese Objekte, zuerst dort, wo er Tests zum Zurücksetzen zwingt: `sessions/index.ts` (5), `windows.ts` (3), `terminals.ts` (3), `attention-window.ts` (3), `stop.ts` (2), `open-environment.ts` (2).
- Vorbild und Warnung: Obsidian brauchte von 1.3.5 bis 1.6.0, um das globale `app` loszuwerden (Review 5.2, O5).
- Ein Lint-Test hält die Zahl der `let`/`Map`/`Set` auf Modulebene in `src/main` (ohne Adapter) fest; sie darf nur fallen.

## Abnahmekriterien

- [ ] Keine exportierte Funktion `provide…` oder `init…` mehr in `src/main` (Lint-Test).
- [ ] Die Zahl der Zustands-Deklarationen auf Modulebene ist mindestens halbiert und gepinnt; vorher und nachher stehen unter `## Comments`.
- [ ] Kein Unit-Test setzt Modulzustand über einen Setter zurück.
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
