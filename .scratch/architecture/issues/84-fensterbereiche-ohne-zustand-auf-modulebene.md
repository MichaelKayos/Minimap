---
stage: verify
---
# 84: Bereiche der Fenster ohne Zustand auf Modulebene

**Früher:** `technik/156`

**What to build:** `src/main/page/window-scope.ts` hält zwei Dinge auf Modulebene: die Tabelle `scopes` (`Map<number, WindowScope>`, Zeile 78) und `logScopeError` (Zeile 80), das `trackWindowScopes` beim Zusammenbau überschreibt. Bis dahin schreibt ein Bereich nur auf die Konsole. `80` hat den Logger zum Parameter gemacht, diese beiden aber bewusst stehen lassen (Kommentar dort). Dazu registriert `trackWindowScopes` `app.on('web-contents-created', …)` ohne Abbau. Rund 30 Module in `src/main` holen sich ihren Bereich über `scopeOf(page)` direkt aus dem Modul, und Tests teilen sich dieselbe Tabelle. Nach diesem Ticket baut `compose` die Bereiche als ein Objekt, gibt es weiter, und ihr Abbau hängt am Abbau der App.

**Type:** task

**Status:** resolved

**Blocked by:** 80

Bezug: [147](80-logger-als-parameter.md), Kommentar zur Abweichung `logScopeError`; [124](65-keine-setter-auf-modulebene.md); [ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md). Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- `createWindowScopes(log)` liefert `{ scopeOf, endScopeOf, rateLimitPerPage, track(app): Disposable, dispose() }`. Die Tabelle lebt im Objekt; `log` kommt als Parameter, einen Zustand „noch ohne Protokoll“ gibt es nicht mehr.
- `compose` baut es einmal, nachdem es den Logger gebaut hat, und reicht es an die Stellen weiter, die heute `scopeOf` importieren (Routen über `RouteDependencies`, die Beobachter in `explorer/`, `workflow/`, `git/`, `terminals.ts`, `start-terminal.ts`, `new-session.ts`, `resume.ts`, `page/window-question.ts`, `ipc/router.ts`). `track(app)` gibt den Listener für `web-contents-created` als `Disposable` zurück, und `compose` besitzt ihn.
- Der Typ `WindowScope` und `WindowPart` bleiben, wo sie sind; nur die Tabelle und das Protokoll ziehen um.
- Tests bauen sich ihr eigenes Objekt statt die Tabelle des Moduls zu teilen.
- Danach sinkt die Zahl im Lint-Test `tests/lint/zustand-auf-modulebene.test.ts` um die beiden Deklarationen; die Obergrenze wird auf den neuen Stand gesenkt.
- Nicht Teil davon: andere Zustände auf Modulebene; das Verhalten der Bereiche (Ende bei `destroyed`, `render-process-gone`, `did-navigate`).

## Abnahmekriterien

- [x] `src/main/page/window-scope.ts` hat keine `let`, `Map` oder `Set` auf Modulebene mehr; die Obergrenze im Lint-Test ist um zwei gesenkt.
- [x] Kein Modul außer `src/main/app/` importiert `scopeOf`, `endScopeOf` oder `rateLimitPerPage` als Wert aus `page/window-scope`.
- [x] Ein Test zeigt: Nach dem Abbau der App hängt kein Listener für `web-contents-created` mehr an der App, und ein Fehler in einem Bereich landet im Protokoll aus `compose`.
- [x] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `80` (Tabelle und `logScopeError` in `window-scope.ts` blieben Zustand auf Modulebene).
- 2026-12-09, umgesetzt. `createWindowScopes(log)` liefert `{ scopeOf, endScopeOf, rateLimitPerPage, track(app), dispose() }` (`WindowScopes`, dazu der Typ `ScopeOf`); `track` nimmt die Hülle (`on` gibt ein `Disposable` zurück) und gibt den Zuhörer für `web-contents-created` als `Disposable` zurück. `compose` baut das Objekt direkt nach `appData`, besitzt es (`own(scopes)`, `own(scopes.track(shell))`) und gibt weiter: `scopeOf` an `createWindows`, `ResumeDependencies`, `StopFromWindowDependencies`, `mayQuit` (Rückfragen) und die Routen; `scopes` selbst über `RouteDependencies` (für `routeApp`: `rateLimitPerPage`). Obergrenze im Lint-Test von 26 auf 24.
- Abweichung vom Entwurf: Die Module, die sich ihren Bereich holten, bekommen `scopeOf` als Parameter oder als Feld ihrer Abhängigkeiten, nicht das ganze Objekt. Neue Parameter: `attachTerminal(…, log, scopeOf)`, `runInStartTerminal(…, log, scopeOf, stop?)`, `showExplorerFolders`/`showPreview`/`showCanvas`/`watchFilesOf`/`startFileSearch`/`showWorkflow` (`contents, scopeOf, log`), `stopFileSearch`/`refreshWorkflow(contents, scopeOf)`, `showGitBranch(path, contents, scopeOf, files)`, `askToLeave(contents, dialog, scopeOf)`, `askStop(owner, scopeOf, question)`, `windowQuestions().ask(owner, scopeOf, send, unanswered?)`; Felder `scopeOf` in `NewSessionDependencies`, `ResumeDependencies`, `StopFromWindowDependencies`, `QuitQuestionHost`, `WindowParts` und den Teilen der Routen. `routeGit`, `routeSearch`, `routeCanvas` nehmen `scopeOf` als Parameter. Reine Typ-Importe (`Disposable`, `ScopeOf`) aus `page/window-scope` bleiben in vielen Modulen; als Wert importiert nur noch `app/compose.ts` (`createWindowScopes`).
- Tests bauen sich je Datei ein eigenes `createWindowScopes(vi.fn())`. Neu: `window-scope.test.ts` (Abbau meldet den Zuhörer ab und beendet offene Bereiche; keine geteilte Tabelle; Fehler beim Beenden landet im Protokoll des Objekts), `compose.test.ts` (Fehler in einem Bereich landet im Protokoll aus `compose`; nach dem Abbau hängt kein `web-contents-created`-Zuhörer mehr an der Hülle und offene Bereiche sind beendet).
- Geprüft (Linux): `VITEST_MAX_WORKERS=1 npm run check` Exit 0; `npm run test:pty` Exit 0; `npm run quality:change -- --base feature/fundament`: „No introduced issues in 50 changed files“ (ein geerbter Befund ausgenommen). Nichts davon für Windows oder macOS.
- E2E-Stufe `fake` nicht gelaufen (laut Auftrag führt der Koordinator sie nach dem Merge aus); das Kriterium bleibt offen.
- Nebenbei gesehen, nicht Teil des Tickets: `workflow/watch.ts` hält mit `onRepoConfigChange`/`onTemplatesChange` weiter Zuhörer auf Modulebene (`watchers`-Tabelle und Listener-Felder); `terminals.ts`, `resume.ts`, `new-session.ts` und `start-terminal.ts` halten weiter ihre Tabellen auf Modulebene.
- 2026-12-09, Review: Alle Kriterien gegen den Code geprüft. `window-scope.ts` hat keine Tabelle und kein `let` mehr auf Modulebene, Obergrenze 26 → 24; als Wert importiert nur `app/compose.ts` (`createWindowScopes`) aus `page/window-scope`, sonst nur `WindowPart` und Typen. Verhalten unverändert (Ende bei `destroyed`, `render-process-gone`, `did-navigate`); Teständerungen verdrahten nur den Aufbau um, keine Prüfung abgeschwächt, keine neuen Unterdrückungen. `npx vitest run tests/unit/main tests/lint/zustand-auf-modulebene.test.ts`: 134 Dateien, 1512 bestanden, 15 übersprungen. E2E-Kriterium abgehakt: Lauf des Koordinators bei 5a89f74f (`npm run test:e2e`, Exit 0; fake 103 bestanden/6 übersprungen, real 3/1, Sprache 1, Englisch 1).
