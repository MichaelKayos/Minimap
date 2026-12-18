# 03: Vorwärtsverweise im Zusammenbau auflösen

**What to build:** Entscheiden und umsetzen, wie `compose` Teile verbindet, die sich gegenseitig brauchen, ohne über Pfeilfunktionen auf Konstanten zuzugreifen, die erst weiter unten entstehen.

**Type:** grilling

**Status:** needs-triage

## Befund

- `src/main/app/compose.ts` greift vor der Deklaration zu: `settings` und `claudeStatus` in `composeProviders` (`:123-124`, entstehen `:182`, `:301`), `later` auf `sessions` und `registry` (`:142`), `worktrees.rootsOf` (`:153`, entsteht `:224`), `windows`, `quitting`, `autopilot`, `hostProcess` in `composeContributions` (`:162`), `broadcast` (`:163`, entsteht `:210`), `worktrees.viewsOf` (`:172`), `sessions` (`:174`), `registry`, `nativeSessions`, `historyGuard` (`:186-187`, entstehen `:208`, `:271`, `:296`), `quitting` (`:204`, `:310`, entsteht `:413`), `sessions.schedulePush` (`:228`, entsteht `:234`).
- Dazu `let appMenu` (`:314`): Der Befehl `app.runCommand` läuft ins Leere, solange das Menü fehlt.
- Ruft ein Teil einen dieser Rückrufe schon beim Bauen, scheitert der Start mit einem `ReferenceError` und landet in `failStart` (`src/main/app/start-failure.ts:20`). Kein Typ und keine Lint-Regel zeigt das; nur Kommentare wie „Erst beim Schließen oder Wechseln gelesen“ (`compose.ts:184`) halten die Reihenfolge.

## Abnahmekriterien

- [ ] Die Entscheidung steht unter Comments: etwa Phasen mit ausdrücklicher Übergabe, ein spät gebundenes Objekt mit Prüfung „noch nicht bereit“, oder Umordnen, wo es geht; mit Grund.
  - Prüfung: standard · Entscheidung nennt Optionen und Grund · manual
- [ ] Nach dem Umbau greift kein Rückruf in `compose.ts` auf eine Konstante zu, die weiter unten deklariert ist, oder jeder verbleibende Fall ist im Code begründet und durch einen Test abgedeckt, der den frühen Aufruf zeigt.
  - Prüfung: standard · Durchsicht von `compose.ts` und neuer Test · manual
- [ ] Start, Abbau und Beenden verhalten sich wie vorher.
  - Prüfung: standard · `tests/unit/main/app/compose.test.ts`, `quit-flow.test.ts` grün; `npm run test:e2e:kern` grün · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Befund auf den gemergten Stand nachgeführt; PR #49 hat neue Vorwärtsverweise gebracht (`hostProcess`, `sources` auf `sessions`, `quitting` für den Erweiterungs-Host).
