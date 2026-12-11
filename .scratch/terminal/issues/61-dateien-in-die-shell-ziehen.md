---
stage: verify
---

# 61: Dateien und Ordner in die Shell ziehen

**What to build:** Eine Datei oder ein Ordner aus dem Explorer der App oder aus dem Dateimanager des Systems, auf das Terminal einer offenen Shell gezogen, fügt den absoluten Pfad ein, in der Schreibweise dieser Shell in Anführungszeichen, dahinter ein Leerzeichen, ohne Enter. Im Feld und in der Kachel im Raster.

**Type:** task

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidung 24. Wunsch des Nutzers vom 11. Dezember 2026.

## Abnahmekriterien

- [x] Loslassen auf dem Terminal einer offenen Shell fügt den absoluten Pfad ein, wie Eingefügtes aus der Zwischenablage (über `paste` von xterm.js, also als Bracketed Paste, wenn die Shell es eingeschaltet hat), ohne abzuschicken; dahinter ein Leerzeichen. Danach hat das Terminal im aktiven Feld die Tastatur.
- [x] Schreibweise je Shell: `pwsh` und `powershell` `"…"`, darin `` ` ``, `$`, `"` und die typografischen Anführungszeichen `“ ” „` mit `` ` `` geschützt; `cmd` `"…"`, `%` außerhalb der Anführungszeichen als `^%`, ein `\` am Ende verdoppelt; `zsh`, `bash`, `sh` und andere POSIX-Shells `'…'` mit `'\''`; `fish` `'…'` mit `\'` und `\\`. Eine unbekannte Shell schreibt wie PowerShell unter Windows, sonst wie POSIX. Fälle in `fixtures/shell-quote/cases.json` (Leerzeichen, Anführungszeichen, `$`, Backtick, `%`, Nicht-ASCII), mit `powershell.exe`, `cmd.exe` und `bash` von Hand nachgeprüft.
- [x] Ein Zug aus dem Baum der App (Datei oder Ordner) und Dateien aus dem Dateimanager des Systems (`api.pathOfFile`) gehen auf allen Systemen, auch mehrere auf einmal, durch Leerzeichen getrennt. Ein Pfad mit Steuerzeichen (Zeilenumbruch, Escape u. a.) fällt weg; bleibt keiner, geschieht nichts.
- [x] Die Shell nimmt an, wo ihr Terminal zu sehen ist: im Feld und in der Kachel im Raster. Eine beendete Shell (oder eine, deren Start noch nicht beantwortet ist) nimmt nichts an. Beim Darüberziehen ist das Terminal hervorgehoben wie das einer Session.
- [x] Die Randzonen eines Feldes mit Shell bleiben: Eine Datei am Rand öffnet sich daneben, ein Ordner zeigt keine Randzonen und geht in die Shell.
- [x] Das Terminal einer Session bleibt, wie es ist: `@pfad` aus dem Baum nur im Vollbild, Dateien von außen nur unter Windows.
- [x] Fremde Daten beim Loslassen (ein nachgemachter Zug aus dem Baum, Text) fügen nichts ein: Der Baum trägt nur eine Marke (`file-drag.ts`).
- [x] Tests: Schreibweise je Shell (Fixture), Annehmen und Ablehnen, Feld und Kachel, Dateien von außen, beendete Shell, Session unverändert; ein E2E-Fall zieht eine Datei und einen Ordner aus dem Baum auf eine Shell.
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-11, angelegt aus dem Wunsch des Nutzers, mit seinen drei Entscheidungen (Plan, Entscheidung 24). Der Baum zieht heute eine Zeile, keine Mehrfachauswahl; mehrere auf einmal kommen aus dem Dateimanager des Systems.
- 2026-12-11, Übergabe in die Prüfspalte (`feature/terminal-59-ziehen-in-shell`, Basis 58a041ec). Bau: Die Schreibweise steht rein in `src/shared/terminal/shell-quote.ts` (`quoteStyleOf`, `quotePath`, `pathsForShell`; Fälle `fixtures/shell-quote/cases.json`), die Art der Shell kennt die Oberfläche aus ihrem Namen (`ShellEntry.shell`, Antwort von `shell.open` bzw. `kept`); kein neuer Kanal. Den absoluten Pfad eines Eintrags setzt die Oberfläche aus `environment.path` und dem Eintrag zusammen (`src/renderer/src/terminal/shell-drop.ts`), der Zug aus dem Baum bleibt bei der Marke (`droppedEntry`, `shellTakesDrop` in `file-drag.ts`). `ShellTerminal.vue` hört an seiner Stelle (`target`): in der Kachel ist das Terminal `inert` und `pointer-events: none`, das Ziehen landet dort auf `.live`. Bis zur Antwort auf `shell.open` (ohne Namen) nimmt die Shell nichts an. Das Terminal einer Session ist unverändert (`TerminalPane.vue`, `terminalTakesDrop`, `droppedInput` nicht angefasst; nur die Zeichenregel `UNSAFE` zog nach `shell-quote.ts` um).
  Schreibweise von Hand nachgeprüft (Programm, das seine Argumente ausgibt): `powershell.exe` 5.1 alle Fälle; ohne Schutz trennt „ den Pfad wirklich in zwei Argumente. `cmd.exe` (Eingabe über stdin) alle Fälle außer Nicht-ASCII, das an der Codepage der Umleitung scheiterte, nicht am Schutz. `bash` (Git Bash) alle POSIX-Fälle. fish nicht geprüft (nicht installiert); `cmd` startet die App nie (Entscheidung 5), die Regel für `%` gilt an der Eingabezeile, nicht in Batch-Dateien.
  `npm run check`: Format, Abhängigkeiten, Typprüfung und Lint grün (0 Fehler); die Unit-Tests scheiterten in vier vollen Läufen an wechselnden, fremden Zeitgrenzen (`branch-watch`, `explorer/watch`, `preview-watch`, `workflow/templates`, `setup`, `MainPages`, Lint-Regeltests), allein jeweils grün; die Maschine lief dabei durch andere Sitzungen bei 85–100 % CPU. `npm test -- --maxWorkers=6 && npm run build && npm run budget && npm run quality` dann grün: 632 Testdateien, 7642 Tests bestanden, 31 übersprungen; Budget und fallow ohne Befund; Deckel 32 von 37 und 27 von 27 (`ShellTerminal.test.ts` dafür geteilt, Fake von xterm.js in `xterm.testutil.ts`). `npm run quality:change -- --base 58a041ec`: kein Befund in 18 geänderten Dateien (nur geerbte CSS-Hinweise in `ShellPane.vue`).
  E2E fake (`npm run build:e2e`, `node tests/e2e/run.mjs --stage=fake`): neuer Fall `30-ziehen-in-shell` (Feld, Kachel, Rand, beendet) allein 4 von 4 grün. Erster voller Lauf 173 bestanden, 4 fremde Fälle gescheitert (04 Board, zweimal 07, 09), 5 nicht gelaufen; zweiter voller Lauf 178 bestanden, 4 gescheitert (04, 07, 28, und 30 „beendete Shell“), alle an „Es wurde kein neues Fenster geöffnet.“ oder Zeitgrenzen bei voller CPU; jeder davon allein grün (07 „Beenden einer Session“ erst im zweiten Versuch). `12-datei-aufs-terminal` (Session) in beiden vollen Läufen grün.
  Nicht geprüft, von Hand offen: Ziehen aus dem Windows-Explorer, dem Finder (macOS) und einem Dateimanager unter Linux auf eine Shell (nur Unit-Tests mit nachgemachtem `api.pathOfFile`); das echte Verhalten von `pwsh`, `zsh` und `fish` mit Bracketed Paste; die Hervorhebung beim Darüberziehen nur als Klasse im Test, nicht angesehen.
  Abweichung vom Wunsch: fish bekommt nicht `'\''`, sondern `\'` und `\\` in `'…'`, weil fish dort den Backslash liest (`'a\'` endete sonst nicht); ungeprüft, fish war nicht da. Entscheidung 24 entsprechend ergänzt.
- 2026-12-11, nach ae31ee26: `VITEST_MAX_WORKERS=6 npm run check` grün (Exit 0; 632 Testdateien, 7642 Tests bestanden, 31 übersprungen; Lint 0 Fehler; Budget und fallow ohne Befund; Deckel 32 von 37 und 27 von 27). Mit sechs Arbeitern, weil die Maschine durch andere Sitzungen ausgelastet war.
- 2026-12-11, umnummeriert von 59 auf 61: PR 20 hat inzwischen eigene Tickets terminal/59 (Dateipfade im Terminal anklickbar) und 60. Nach dem Merge mit PR 20 (`eb6241d9`): `npm run check` mit `VITEST_MAX_WORKERS=6` 7698 Tests bestanden, 3 gescheitert. Zwei davon (`ProjectSetup.test.ts`) waren Zeitüberschreitungen unter Last und bestanden allein, 12 von 12. Der dritte war der Lint-Test `reichweite-der-shells`, der schon auf PR 20 selbst rot war (⋯-Menü `PaneMenu.vue` liest jetzt den Store der Shells); er ist korrigiert. Volle E2E-Stufe `fake`: 184 bestanden, 0 gescheitert.
