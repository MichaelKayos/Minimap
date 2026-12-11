# 59: Dateien und Ordner in die Shell ziehen

**What to build:** Eine Datei oder ein Ordner aus dem Explorer der App oder aus dem Dateimanager des Systems, auf das Terminal einer offenen Shell gezogen, fügt den absoluten Pfad ein, in der Schreibweise dieser Shell in Anführungszeichen, dahinter ein Leerzeichen, ohne Enter. Im Feld und in der Kachel im Raster.

**Type:** task

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidung 24. Wunsch des Nutzers vom 11. Dezember 2026.

## Abnahmekriterien

- [ ] Loslassen auf dem Terminal einer offenen Shell fügt den absoluten Pfad ein, wie Eingefügtes aus der Zwischenablage (über `paste` von xterm.js, also als Bracketed Paste, wenn die Shell es eingeschaltet hat), ohne abzuschicken; dahinter ein Leerzeichen. Danach hat das Terminal im aktiven Feld die Tastatur.
- [ ] Schreibweise je Shell: `pwsh` und `powershell` `"…"`, darin `` ` ``, `$`, `"` und die typografischen Anführungszeichen `“ ” „` mit `` ` `` geschützt; `cmd` `"…"`, `%` außerhalb der Anführungszeichen als `^%`, ein `\` am Ende verdoppelt; `zsh`, `bash`, `sh` und andere POSIX-Shells `'…'` mit `'\''`; `fish` `'…'` mit `\'` und `\\`. Eine unbekannte Shell schreibt wie PowerShell unter Windows, sonst wie POSIX. Fälle in `fixtures/shell-quote/cases.json` (Leerzeichen, Anführungszeichen, `$`, Backtick, `%`, Nicht-ASCII), mit `powershell.exe`, `cmd.exe` und `bash` von Hand nachgeprüft.
- [ ] Ein Zug aus dem Baum der App (Datei oder Ordner) und Dateien aus dem Dateimanager des Systems (`api.pathOfFile`) gehen auf allen Systemen, auch mehrere auf einmal, durch Leerzeichen getrennt. Ein Pfad mit Steuerzeichen (Zeilenumbruch, Escape u. a.) fällt weg; bleibt keiner, geschieht nichts.
- [ ] Die Shell nimmt an, wo ihr Terminal zu sehen ist: im Feld und in der Kachel im Raster. Eine beendete Shell (oder eine, deren Start noch nicht beantwortet ist) nimmt nichts an. Beim Darüberziehen ist das Terminal hervorgehoben wie das einer Session.
- [ ] Die Randzonen eines Feldes mit Shell bleiben: Eine Datei am Rand öffnet sich daneben, ein Ordner zeigt keine Randzonen und geht in die Shell.
- [ ] Das Terminal einer Session bleibt, wie es ist: `@pfad` aus dem Baum nur im Vollbild, Dateien von außen nur unter Windows.
- [ ] Fremde Daten beim Loslassen (ein nachgemachter Zug aus dem Baum, Text) fügen nichts ein: Der Baum trägt nur eine Marke (`file-drag.ts`).
- [ ] Tests: Schreibweise je Shell (Fixture), Annehmen und Ablehnen, Feld und Kachel, Dateien von außen, beendete Shell, Session unverändert; ein E2E-Fall zieht eine Datei und einen Ordner aus dem Baum auf eine Shell.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-11, angelegt aus dem Wunsch des Nutzers, mit seinen drei Entscheidungen (Plan, Entscheidung 24). Der Baum zieht heute eine Zeile, keine Mehrfachauswahl; mehrere auf einmal kommen aus dem Dateimanager des Systems.
