---
stage: build
---
# 156: Bereiche der Fenster ohne Zustand auf Modulebene

**What to build:** `src/main/page/window-scope.ts` hält zwei Dinge auf Modulebene: die Tabelle `scopes` (`Map<number, WindowScope>`, Zeile 78) und `logScopeError` (Zeile 80), das `trackWindowScopes` beim Zusammenbau überschreibt. Bis dahin schreibt ein Bereich nur auf die Konsole. `147` hat den Logger zum Parameter gemacht, diese beiden aber bewusst stehen lassen (Kommentar dort). Dazu registriert `trackWindowScopes` `app.on('web-contents-created', …)` ohne Abbau. Rund 30 Module in `src/main` holen sich ihren Bereich über `scopeOf(page)` direkt aus dem Modul, und Tests teilen sich dieselbe Tabelle. Nach diesem Ticket baut `compose` die Bereiche als ein Objekt, gibt es weiter, und ihr Abbau hängt am Abbau der App.

**Type:** task

**Status:** ready-for-agent

**Blocked by:** 147

Bezug: [147](147-logger-als-parameter.md), Kommentar zur Abweichung `logScopeError`; [124](124-keine-setter-auf-modulebene.md); [ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md). Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- `createWindowScopes(log)` liefert `{ scopeOf, endScopeOf, rateLimitPerPage, track(app): Disposable, dispose() }`. Die Tabelle lebt im Objekt; `log` kommt als Parameter, einen Zustand „noch ohne Protokoll“ gibt es nicht mehr.
- `compose` baut es einmal, nachdem es den Logger gebaut hat, und reicht es an die Stellen weiter, die heute `scopeOf` importieren (Routen über `RouteDependencies`, die Beobachter in `explorer/`, `workflow/`, `git/`, `terminals.ts`, `start-terminal.ts`, `new-session.ts`, `resume.ts`, `page/window-question.ts`, `ipc/router.ts`). `track(app)` gibt den Listener für `web-contents-created` als `Disposable` zurück, und `compose` besitzt ihn.
- Der Typ `WindowScope` und `WindowPart` bleiben, wo sie sind; nur die Tabelle und das Protokoll ziehen um.
- Tests bauen sich ihr eigenes Objekt statt die Tabelle des Moduls zu teilen.
- Danach sinkt die Zahl im Lint-Test `tests/lint/zustand-auf-modulebene.test.ts` um die beiden Deklarationen; die Obergrenze wird auf den neuen Stand gesenkt.
- Nicht Teil davon: andere Zustände auf Modulebene; das Verhalten der Bereiche (Ende bei `destroyed`, `render-process-gone`, `did-navigate`).

## Abnahmekriterien

- [ ] `src/main/page/window-scope.ts` hat keine `let`, `Map` oder `Set` auf Modulebene mehr; die Obergrenze im Lint-Test ist um zwei gesenkt.
- [ ] Kein Modul außer `src/main/app/` importiert `scopeOf`, `endScopeOf` oder `rateLimitPerPage` als Wert aus `page/window-scope`.
- [ ] Ein Test zeigt: Nach dem Abbau der App hängt kein Listener für `web-contents-created` mehr an der App, und ein Fehler in einem Bereich landet im Protokoll aus `compose`.
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `147` (Tabelle und `logScopeError` in `window-scope.ts` blieben Zustand auf Modulebene).
