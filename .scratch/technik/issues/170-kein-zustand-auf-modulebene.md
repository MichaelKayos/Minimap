---
stage: verify
---
# 170: Kein Zustand auf Modulebene außerhalb der Adapter

**What to build:** Kein Zustand auf Modulebene außerhalb der Adapter.

**Type:** task

**Blocked by:** [technik/167](167-waechter-im-zusammenbau-ein-helfer-fuers-folgen.md), [technik/169](169-electron-aus-der-huelle.md), [sessions/48](../../sessions/issues/48-session-access-als-reine-funktion.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.7, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.2. **Was:** Was übrig ist (`window-title`, `attention-window`, `stop`, `stop-from-window`, `workflow/watch`, Closures in `quit-question`, `leave`, `stop-question`, der Setter `onAttachmentsChanged`), entsteht im Zusammenbau. Der Zähltest wird zu einer ESLint-Regel für `let`, `new Map` und `new Set` auf Modulebene unter `src/main` außerhalb der Adapter.

## Abnahmekriterien

- [x] Die Regel meldet null Stellen ohne Unterdrückung; der Zähltest ist gelöscht.
- [x] Zwei Aufrufe von `compose` in einem Test teilen keinen Zustand.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt (Paket 2.7, Branch `pol/technik-170`), Kriterien nicht abgehakt:
  - **Vorher** (Zähltest, ohne Adapter, 11 Stellen): `windows/attention-window.ts` (`waitingOf`, `counts`, `followed`), `windows/window-title.ts` (`bases`, `suffixes`), `quit/stop-from-window.ts` (`requested`), `workflow/read.ts` (`remembered`), `workflow/watch.ts` (`repoConfigListener`, `templateWatch`, `localTemplateWatches`), `workflow/write-queue.ts` (`queues`). Dazu versteckter Zustand in `windowQuestions(…)` auf Modulebene in `windows/leave.ts`, `quit/quit-question.ts`, `quit/stop-question.ts` (vom Zähltest nicht erfasst).
  - **Nachher:** 0 Stellen, ohne Unterdrückung. `createWindowTitles` und `createAttention` entstehen in `createWindows`; `createLeave()` und `createQuit(leave)` (`quit/create-quit.ts`: `mayQuit`, `stopFromWindow`, beide Antworten) und `createBoard({ files, watcher, scopeOf, log })` (`workflow/board.ts`: `state` mit Lesegedächtnis und Warteschlange, `watch` mit Wächtern und Zuhörern) baut `compose` einmal und reicht sie über `WindowParts.leave` und `RouteDependencies` (`leave`, `quit`, `board`) weiter. Die Schreiber im Board (`createTicket`, `updateTicket`, `createFeature`, `editFeature`, `assignEpic`, `setFeatureSunset`) nehmen `BoardState` als erstes Argument.
  - **Regel:** `allowedCalls.moduleState` und `allowedCalls.moduleSetter` in `eslint.config.js` (`no-restricted-syntax` für `src/main/**` außer Adapter; `let`, `new Map/Set/WeakMap/WeakSet`, auch exportiert, mit Typangabe oder `as`; dazu exportierte `provide…`/`init…`). `tests/lint/zustand-auf-modulebene.test.ts` gelöscht, `tests/lint/kein-zustand-auf-modulebene.test.ts` zeigt mit erfundenen Dateien, dass die Regel greift und Adapter, Tests und Zustand in Funktionen durchgehen.
  - **Zwei `compose`:** Fall „zwei Aufrufe von compose teilen keinen Zustand“ in `tests/unit/main/app/compose.test.ts` (eigene Bereiche und eigene Rückfragen je Instanz; die Antwort der anderen Instanz ändert nichts).
  - **Grün:** `npm run typecheck`, `npm run lint`, `npx vitest run --project node tests/unit/main tests/unit/shared tests/unit/scripts` (215 Dateien), `npm run check:fast`, Lint-Tests `kein-zustand-auf-modulebene`, `ordner-des-hauptprozesses`, `richtungen`, `grenzen`, `unterdrueckungen`, `luecken-der-regeln`, `typbasiert`, `npm run quality:change -- --base feature/fundament` (keine neuen Befunde), `npm run build`, `npm run budget`. Nicht gelaufen: `npm run check`, E2E.
  - **Hinweis:** `onAttachmentsChanged` ist seit sessions/48 ein Mitglied des Objekts aus `createTerminals`, kein Modul-Setter mehr; dort unverändert. Die `WindowPart`-Tabellen auf Modulebene (`explorer/watch.ts`, `canvas-watch.ts`, `preview-watch.ts`, `file-search.ts`, `git/branch-watch.ts`) fasst die Regel nicht (kein `new Map`); sie hängen am Bereich der Fenster aus `compose` und teilen nichts zwischen Instanzen.
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Offen für die Prüfung: `new WindowPart()` auf Modulebene (fünf Dateien in `explorer/` und `git/`) fasst die Regel nicht; sie hängen an den Fensterbereichen und teilen nichts zwischen Instanzen.
