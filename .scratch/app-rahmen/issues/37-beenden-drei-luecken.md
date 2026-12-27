# 37: Beenden: Weg ohne Rückfrage, Abmelden vom System, keine Fenster während der Schritte

**What to build:** Beenden: Weg ohne Rückfrage, Abmelden vom System, keine Fenster während der Schritte.

**Type:** bug

**Blocked by:** architecture/89

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.3. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Beenden: Weg ohne Rückfrage, Abmelden vom System, keine Fenster während der Schritte. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.3. **Was:** (a) Ist keine Umgebung offen und kein Stoppen im Gang, hält `before-quit` nichts an. (b) `second-instance` und `activate` öffnen kein Fenster, solange das Beenden läuft. (c) Die Phase `allowed` fällt nach einer Frist auf `idle` zurück, wenn `will-quit` ausbleibt. (d) Ein Fehler in `compose` vor `whenReady` endet mit Meldung und `exit(1)`. (e) Abmelden und Herunterfahren unter Windows (`query-session-end`, `session-end`; Doku von Electron 45 lesen) laufen in denselben Ablauf.

## Abnahmekriterien

- [x] Je Punkt (a) bis (d) ein Unit-Test am Ablauf, der vorher scheitert.
- [ ] (e): Verhalten in der Doku belegt und umgesetzt; unter Windows und macOS nicht geprüft, das steht als offenes Kriterium für einen Menschen.
- [ ] macOS: „Abmelden wird nicht mehr abgebrochen, wenn nichts offen ist“ bleibt offen für einen Mac.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Branch `pol/app-rahmen-37`), Kriterien zur Prüfung offen; (e) und das macOS-Kriterium bleiben offen für einen Menschen:
  - (a) `quitFlow` bekommt `quiet()`; `compose.ts` setzt es auf „keine Umgebungsseite offen und `anyStopping()` falsch“ (neu in `quit/stop.ts`). Dann lässt `before-quit` ohne Rückfrage durch und die Phase wird `allowed`. Test: `quit-flow.test.ts` „ist keine Umgebung offen und kein Stoppen im Gang, hält before-quit nichts an …“.
  - (b) `second-instance` (in `compose.ts`) und `activate` (`window-lifecycle.ts`, neue Abhängigkeit `quitting`) tun nichts, solange `isQuitting()` gilt (`allowed`, `running`, `done`). Während die Rückfrage offen ist, holt ein zweiter Start das Fenster weiter nach vorn. Tests: `compose.test.ts` „öffnet kein Fenster, solange das Beenden läuft …“, `window-lifecycle.test.ts` „öffnet bei activate kein Fenster …“.
  - (c) `allowed` startet eine Frist (`allowedLimitMs`, in `compose.ts` 10 s). Bleibt `will-quit` aus, fällt die Phase auf `idle`: Die Fenster fragen wieder nach ungespeicherten Änderungen, das nächste Beenden fragt wieder. `will-quit` und `session-end` löschen die Frist, bevor die Schritte laufen; der Abbau läuft weiter erst als letzter Schritt, also nie in `allowed`. Tests: „nach der Frist fällt „beschlossen“ zurück …“ und „kommt will-quit rechtzeitig, bleibt es beim Beenden“.
  - (d) `compose` baut über `build` zusammen; ein Fehler darin und der `catch` von `whenReady` enden in `failStart`: Protokoll, Dialog `appStart`, `lifecycle.dispose()`, `exit(1)`. Grenze: Wirft es vor dem Protokoll (`shell.info`), steht der Fehler nur auf der Konsole; vor `logged(log)` gibt es keinen Dialog. Tests: `compose.test.ts` „ein Fehler im Zusammenbau vor „bereit“ endet mit Meldung, Abbau und exit(1)“ und „auch ein Fehler vor dem Protokoll endet mit exit(1) …“.
  - (e) Doku von Electron 45.5.0 (`node_modules/electron/electron.d.ts`): `query-session-end` und `session-end` sind Ereignisse von `BaseWindow` (nur `win32`), nicht von `app`; Argument `WindowSessionEndEvent` mit `reasons` (`shutdown`, `close-app`, `critical`, `logoff`). `query-session-end`: „Calling `event.preventDefault()` can delay the system shutdown“. `session-end`: „Once this event fires, there is no way to prevent the session from ending.“ `before-quit`, `will-quit` und `quit`: „On Windows, this event will not be emitted if the app is closed due to a shutdown/restart of the system or a user logout.“ Umsetzung: Der Adapter (`adapters/electron/app-shell.ts`) hängt beide Ereignisse an jedes Fenster, auch an später entstehende (`browser-window-created`); der Port `AppShellEvents` kennt sie. Im Ablauf: `query-session-end` lässt bei `quiet()` durch, sonst hält es an und stellt die Rückfrage einmal, auch wenn jedes Fenster meldet (kein `again`); `session-end` führt ohne Rückfrage sofort die Schritte aus und beendet danach mit dem einen `app.quit()`; eine späte Antwort der Rückfrage ändert dann nichts mehr. Nicht unter Windows geprüft: ob Windows nach dem Anhalten mit „Diese App verhindert das Herunterfahren“ wartet und nach dem Ende der App weitermacht, und wie viel von den Schritten nach `session-end` noch läuft, bevor der Prozess endet. Offen für einen Menschen mit Windows.
  - macOS: nicht geprüft; dass Abmelden nicht mehr abbricht, wenn nichts offen ist, folgt nur aus (a). Offen für einen Mac.
  - Läufe (nur Linux): `npm run typecheck`, `npm run lint`, `npm run check:fast` (6 Dateien, 60 bestanden, 4 übersprungen nur unter Windows), `npx vitest run --project lint` (16 Dateien grün), `npm run quality:change -- --base feature/fundament`: „No issues in 10 changed files“. Jeder neue Test scheiterte gegen den alten Stand von `src/` (geprüft per `git stash`). E2E gezielt: `MINIMAP_E2E_GREP="Beenden" … --stage=fake` 4 bestanden, 1 übersprungen; `MINIMAP_E2E_GREP="Zweite Stufe: echte Plattform" … --stage=real` 3 bestanden, 1 übersprungen. Kein volles `npm run check` (Speicher).
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Kriterium 1 abgehakt. Offen bleiben (e) (Verhalten beim Herunterfahren unter Windows) und das macOS-Kriterium (Abmelden); beide brauchen einen Menschen am jeweiligen System. Darum bleibt das Ticket in seiner Spalte.
