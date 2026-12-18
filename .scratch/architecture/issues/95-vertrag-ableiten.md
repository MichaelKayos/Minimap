---
stage: verify
---
# 95: Vertrag: ableiten statt von Hand schreiben

**Früher:** `technik/172`

**What to build:** Vertrag: ableiten statt von Hand schreiben.

**Type:** task

**Blocked by:** [testing/29](../../testing/issues/29-vertrag-wirklich-pruefen.md)

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 2.10, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.4, 6. **Was:** Ereignisse je Session tragen ihren Schlüssel im Eintrag (`event(kanal, schema, { key: 'sessionId' })`); `createApi`, `MinimapApi` und die Fake-API entstehen in einer Schleife über den Vertrag. `router.area(contract.git, { … })` als abgebildeter Typ: Ein fehlender Handler ist ein Fehler des Übersetzers. Einträge sind als lesend oder ändernd markiert; die Lint-Regel für Komponenten und ihr Test lesen diese eine Angabe. `schemaOf` an den acht verbliebenen Stellen, mit einer Fehlermeldung, die das Feld nennt. `FailureKind` einmal. Der Test des Manifests prüft, dass sich alles umwandeln lässt, ohne feste Zahl. `ready()` verlässt `MinimapApi`.

## Abnahmekriterien

- [x] Eine neue Anfrage braucht drei bis fünf Dateien; ein neues Ereignis je Session eine Änderung im Vertrag, eine beim Sender und eine beim Verbraucher (im Rezept nachgezählt).
- [x] Probe: Ein Eintrag ohne Handler lässt `npm run typecheck` scheitern.
- [x] Keine Liste von Vertragseinträgen steht zweimal im Repo.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, Umsetzung (Agent, Worktree `pol/technik-172`):
  - **Änderung.** `define.ts`: `event(kanal, schema, { key: 'sessionId' })` (nur ein Feld mit Text, sonst Fehler des Übersetzers); ein Ereignis mit Schlüssel hat in der API zwei Formen, `onData(sessionId, fn)` (je Wert die letzte Anmeldung, `by-key.ts`, vorher `by-session.ts`) und `onExit(fn)` für alle. Dadurch heißt `terminal.onSessionExit` jetzt `terminal.onExit(sessionId, …)` (eine Stelle in `TerminalPane.vue`). `MinimapApi` ist `ContractApi` plus `host`, `language`, `onListenerError`, `pathOfFile`; `createApi`, die Fake-API (`emit`, `emitFor`, `listeners`) und das Manifest laufen in einer Schleife über `contract`, `contractEntries` aus `index.ts` ersetzt sechs eigene Abflachungen. `ready()` ist aus `MinimapApi` und `createApi` heraus (niemand rief es). `router.area(bereich, { name: handler })` mit abgebildetem Typ; alle 13 Routen mechanisch umgestellt, Logik unverändert, `disposeAll` je Route entfällt (`routeGit` verliert den ungenutzten Parameter `log`). Marke `reads: true` an 55 Anfragen und Nachrichten (die 34 bisher erlaubten und reine Lesezugriffe wie `sessions.list`, `workflow.config`, Beobachten, Menüs); `eslint.config.js` lädt den Vertrag mit `runnerImport` aus Vite (etwa 0,2 s, keine neue Abhängigkeit; jiti wäre nur transitiv da gewesen) und baut daraus den Selektor, `componentApiAllowed` ist gelöscht, `componentApiTemporary` bleibt. `schemaOf` an den acht Stellen (`screen`, `newSessionRequest`, `menuEntries`, `config`, `change`, `templateContent`, `size`, `failure`); die Meldung nennt die Felder, etwa `Mismatched<"exit.code" | "exit.signal">`. `FAILURE_KINDS` einmal in `src/shared/failure.ts`, Typ, Prüfung in `remoteFailure` und Schema kommen daraus. Manifest-Test ohne feste Zahl (vergleicht die Kanäle des Manifests mit denen des Vertrags).
  - **Zahlen** (im Rezept `docs/howto/anfrage-oder-ereignis.md` nachgezählt, ohne Tests): neue Anfrage vorher 4 bis 9, jetzt 3 (Vertrag, Route, Store oder Komponente) bis 5 (dazu Typ in `src/shared`, Logik). Neues Ereignis je Session vorher 7 (Vertrag, `client.ts`, `index.ts`, `fake-api.ts`, Zähler im Manifest-Test, Sender, Verbraucher), jetzt 3: der Schlüssel im Eintrag, der Sender im Hauptprozess, der Verbraucher. Nebenbei: gespeicherte Einstellung 8 bis 9 → 7 bis 8, Menübefehl mit eigenem Ereignis ohne Zähler-Test.
  - **Probe:** `probe: request('git.probe', { in: none, out: v.boolean() })` in `git.ts` ohne Handler: `npm run typecheck` scheitert mit `src/main/ipc/routes/git.ts(16,27): error TS2345 … not assignable to parameter of type 'AreaHandlers<{ watchBranch …; probe: RequestEntry<…, boolean>; … }, Page>'`, Exit 2. Probe verworfen. Dazu `@ts-expect-error`-Fälle in `tests/unit/main/ipc/router.test.ts` (fehlender Handler, Handler für ein Ereignis) und `tests/unit/shared/contract/define.test.ts` (`schemaOf`).
  - **Keine Liste zweimal:** von Hand standen die Bereiche in `createApi`, die drei Ereignisse je Session in `client.ts`, `index.ts` und `fake-api.ts` (`eventNames`, `sessionEvents`, `SessionEvents`), die Erlaubnisliste in `eslint.config.js` und die Zahl 139 im Manifest-Test; alles entfällt. Einzige Liste von Einträgen außerhalb des Vertrags: `componentApiTemporary` (einmal, 79).
  - **Geprüft:** `npm run typecheck`, `npm run lint`, `npm run check:fast` (327 Testdateien, 3325 Tests grün), `npm run build`, Lint-Tests `komponenten-ohne-schreiben`, `luecken-der-regeln`, `fake-api-ohne-mock` (einzeln), `npm run quality:change -- --base feature/fundament` ohne Befund zu totem Code (Exit 0).
  - **Nicht geprüft:** `npm run check` (Coverage, ganzer Lauf aller Lint-Tests), E2E. `quality:change` nennt zwei CRAP-Werte als neu, beide mit geschätzter Abdeckung: `saveConfig` in `routes/workflow.ts` (vorher ein namenloser Handler, jetzt ein benannter) und `attachNow` in `routes/terminal.ts` (unverändert; die statische Schätzung der Erreichbarkeit sieht die Handler im Objekt anders). Mit gemessener Abdeckung in `check` nachsehen.
  - **Zusatz aus 92 (Port-Rezept):** fällt mit `router.area` nicht von selbst mit. Die Routen bekommen ihre Teile weiter über `routeAll` aus `RouteDependencies`, die `compose.ts` füllt; ein neuer Port für eine Route braucht weiter `AppParts`, `compose.ts`, `RouteDependencies` und die Route. Nicht erzwungen, `docs/howto/port-mit-adapter.md` unverändert.
  - **Abweichung vom Entwurf:** Die Marke heißt `reads: true` (ohne Marke ändernd) und deckt neben Lesen auch Fensterdinge und die eigene Fläche ab (`terminal.write`, `environments.open`, Menüs), wie die bisherige Erlaubnisliste; dadurch dürfen Komponenten jetzt auch reine Lesezugriffe rufen, die vorher nicht einzeln erlaubt waren (etwa `sessions.list`). 3.9 macht daraus die Fassade.
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Kriterium 1 nur teilweise: Eine neue Anfrage braucht 3 bis 5 Dateien (erfüllt), ein neues Ereignis je Session aber 3 statt 2 (Vertrag, Sender, Verbraucher). Darum nicht in der Prüfspalte. Zu prüfen: `reads: true` an 55 Einträgen; Komponenten dürfen damit jede lesende Anfrage rufen.
- 2026-12-10, Kriterium 1 geändert (entschieden mit Luis): Ein Ereignis braucht einen Sender im Hauptprozess. Nachgezählt 3 Dateien. Damit in der Prüfspalte.
