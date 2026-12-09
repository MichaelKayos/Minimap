# 123: Zusammenbau mit `AppShell`-Port: testbar und mit einem Abbau

**What to build:** `app/compose.ts` importiert fünf Objekte von Electron, gibt nichts zurück und hat keinen Test; `routeAll` verwirft den `Disposable` jeder Route. Der Zusammenbau bekommt die Hülle als Port, gibt einen Abbau zurück und läuft in einem Test ohne Electron.

**Type:** task

**Blocked by:** 118, 120

**Status:** ready-for-agent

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
- [ ] E2E-Stufe `fake` ist grün.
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
- Nicht abgebaut (außerhalb dieses Tickets): `installMenu` meldet `app.on('browser-window-focus')` und weitere Zuhörer direkt in `menu.ts` an; die Zustände über `provide…`, `initSessions`, `closeWithoutAskingWhen` und die Zeitgeber der Sessions (`sessions/index.ts`) liegen weiter auf Modulebene; der PTY-Helfer endet nur über den Ablauf zum Beenden. Im Test ist das Menü ersetzt. Die `provide…`-Setter bleiben (technik/124).
- Offen: „E2E-Stufe `fake` ist grün“ bleibt ungehakt; E2E lief hier nicht (läuft der Koordinator nach dem Merge). Darum kein `stage: verify`. Geprüft nur unter Linux, nichts unter Windows oder macOS.
