# 64: Zusammenbau mit `AppShell`-Port: testbar und mit einem Abbau

**Früher:** `technik/123`

**What to build:** `app/compose.ts` importiert fünf Objekte von Electron, gibt nichts zurück und hat keinen Test; `routeAll` verwirft den `Disposable` jeder Route. Der Zusammenbau bekommt die Hülle als Port, gibt einen Abbau zurück und läuft in einem Test ohne Electron.

**Type:** task

**Blocked by:** 61, reliability/08

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `compose(parts, shell): Disposable`. `AppShell` in `src/main/ports/`: eine Instanz je Profil, Pfade und App-Angaben, „bereit“, zweiter Start, IPC (`RouterIpc`), Rechte, Lebenszyklus-Ereignisse, Thema. Umsetzung in `src/main/adapters/electron/`.
- `ipc/routes/all.ts:32-45` sammelt die `Disposable` der Routen und gibt sie zurück.
- Ein Vitest-Fall baut mit Fakes zusammen, prüft die Reihenfolge des Starts und dass der Abbau alle Handler, Wächter und Zeitgeber entfernt.
- Vorbild: der `Component`-Baum bei Obsidian (Review 5.2, O4): Was etwas anlegt, gibt es beim Abbau frei.

## Abnahmekriterien

- [x] `src/main/app/compose.ts` importiert `electron` nicht mehr.
- [x] Ein Unit-Test baut den Hauptprozess mit Fakes zusammen und wieder ab; danach ist kein Handler mehr angemeldet.
- [x] `compose.ts` hat keine fallow-Befunde und mehr als 80 % Abdeckung.
- [x] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
- 2026-12-09, umgesetzt auf `fund/technik-123`:
  - `compose(parts, shell): Disposable`; Port `src/main/ports/app-shell.ts` (`AppShell`, dazu `RouterIpc` und `IpcEventLike`, umgezogen aus `ipc/router.ts`, weil Ports nichts aus `ipc/` importieren dürfen). Umsetzung `src/main/adapters/electron/app-shell.ts`; `app/host-parts.ts` reicht sie als `hostShell` an `main/index.ts` und `tests/e2e/main-real.ts`, `tests/e2e/main.ts` nimmt den Adapter direkt.
  - `routeAll` gibt den `Disposable` aller Routen zurück (`disposeAll`). `logUncaught` und `onAttachmentsChanged` geben ebenfalls einen `Disposable` zurück, damit der Abbau auch sie abmeldet.
  - Test `tests/unit/main/app/compose.test.ts` (7 Fälle): Reihenfolge des Starts, Abbau (IPC, Ereignisse der Hülle, Rechte, Zuhörer an `process`), Abbau vor „bereit“, zweiter Start, App-ID unter Windows (nur der Fake, `platform.id = 'win32'`), Fehler beim Start, Rechte und Lebenszyklus. `electron` ist dort ein leeres Modul.
  - Abdeckung `compose.ts` im Einzellauf (v8): Anweisungen 84,9 %, Zeilen 84,8 %, Zweige 62,5 %, Funktionen 54,2 % (offen sind vor allem die Abhängigkeiten der Routen, etwa `renameDependencies`, die erst ein Aufruf über IPC erreicht, und die Rückfrage beim Beenden).
  - `VITEST_MAX_WORKERS=1 npm run check`: grün (Exit 0; 456 Testdateien, 5079 Tests bestanden, 15 übersprungen). `npm run quality:change -- --base feature/fundament`: „No issues in 17 changed files“, dead code 0, complexity 0, duplication 0.
- Abweichungen vom Entwurf:
  - Lint: `ipcMain` und `app.getPath`/`getAppPath`/`getVersion`/`isPackaged` waren nur in `src/main/app` und `src/main/ipc` erlaubt. Weil die Umsetzung laut Entwurf in `adapters/electron/` liegt, erlaubt `eslint.config.js` beides jetzt auch in genau `src/main/adapters/electron/app-shell.ts` (die übrigen Electron-Adapter nicht); `tests/lint/grenzen.test.ts` prüft das. Der Test „app.quit() an genau einer Stelle“ führt jetzt zwei Zeilen: den Aufruf im Ablauf (`app/quit-flow.ts`) und die Umsetzung im Adapter. `compose.ts` übergibt `shell.quit.bind(shell)` an den Ablauf, ruft also selbst nicht. `compose.ts` steht neu in der Liste der Dateien ohne `electron`-Import (grenzen.test.ts).
  - Die Zahl der offenen Fenster für `activate` kommt jetzt aus dem Fenster-Register (`electronWindows.pages().length`) statt aus `BrowserWindow.getAllWindows()`; das Register lässt zerstörte Fenster weg. Fenster und Menü sind nicht Teil der Hülle (wie im Entwurf).
  - Rechte nach dem Abbau: Der Adapter setzt die Handler nicht auf `null` (dann gäbe Electron jedes Recht), sondern auf „immer nein“.
- Nicht abgebaut (außerhalb dieses Tickets): `installMenu` meldet `app.on('browser-window-focus')` und weitere Zuhörer direkt in `menu.ts` an; die Zustände über `provide…`, `initSessions`, `closeWithoutAskingWhen` und die Zeitgeber der Sessions (`sessions/index.ts`) liegen weiter auf Modulebene; der PTY-Helfer endet nur über den Ablauf zum Beenden. Im Test ist das Menü ersetzt. Die `provide…`-Setter bleiben (65).
- Offen: „E2E-Stufe `fake` ist grün“ bleibt ungehakt; E2E lief hier nicht (läuft der Koordinator nach dem Merge). Darum kein `stage: verify`. Geprüft nur unter Linux, nichts unter Windows oder macOS.
- 2026-12-09, Review: resolved.
  - Alle Kriterien selbst geprüft. `compose.ts` importiert `electron` nicht mehr (grep, Lint-Test in `grenzen.test.ts`). `npx vitest run tests/unit/main/app tests/lint tests/unit/main/ipc tests/unit/main/logger.test.ts`: 36 Dateien, 298 Tests grün. Abdeckung `compose.ts` im Einzellauf (v8): Anweisungen 84,9 %, Zeilen 84,8 %. `fallow audit --base 7d69aba1~1`: keine neuen Befunde. E2E-Stufe `fake` grün auf `b39ab7fd`, das `7d69aba1` enthält (`git merge-base --is-ancestor`): 101 bestanden, 6 übersprungen, 0 fehlgeschlagen (Lauf des Koordinators, Linux). `npm run check` nicht selbst gelaufen; der Lauf der Umsetzung (grün) gilt.
  - Mutationen in `compose.ts`, je einzeln und wieder zurückgesetzt: ohne `own(...)` um `logUncaught()`, `restrictPermissions`, `shell.on` oder `routeAll` schlägt „baut alles wieder ab“ fehl (bei `shell.on` auch „Abbau vor bereit“). IPC-Handler, Ereignisse der Hülle, Rechte und Zuhörer an `process` sind also je geprüft.
  - Lint: Die Lockerung ist vom Entwurf gedeckt (Umsetzung in `adapters/electron/`) und eng: genau eine Datei (`appShellAdapter`, kein Glob), aus dem Block der Electron-Adapter herausgenommen und mit denselben Regeln wie `src/main/app` versehen; `shell.ts` bleibt gesperrt (Test). Der Test zu `app.quit()` führt zwei Stellen, sucht aber weiter jedes `.quit()` in `src/main`: Ein zweiter Aufruf von `shell.quit()` fiele auf. Einziger Aufrufer von `shell.quit` ist `quitFlow` über `shell.quit.bind(shell)` in `compose.ts` (grep).
  - Abweichungen tragfähig: `electronWindows.pages()` ist `BrowserWindow.getAllWindows()` ohne zerstörte Fenster, für `activate` gleichwertig oder genauer. „Immer nein“ nach dem Abbau statt `null` ist richtig, weil Electron ohne Handler jedes Recht gibt.
  - Hinweise, nicht blockierend: (1) Der Abbau von `onAttachmentsChanged` ist nirgends geprüft; ohne `own(...)` darum bleiben alle 7 Fälle grün, und `terminals.test.ts` testet das neue `dispose` nicht. (2) Die Zuhörer in `menu.ts`, die Zeitgeber der Sessions und der PTY-Helfer bleiben beim Abbau stehen; das Kriterium verlangt nur die Handler im Test mit Fakes (Menü ersetzt), der Entwurf nennt auch Zeitgeber. Gehört in ein eigenes Ticket, falls der Abbau vollständig werden soll.
  - Keine neuen `eslint-disable`, `fallow-ignore` oder übersprungenen Tests; keine Tests abgeschwächt.
