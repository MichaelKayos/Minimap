# Shell: „Neues Terminal“ neben „Neue Session“

Neben einer neuen Claude-Session soll man in einer Umgebung auch ein einfaches Terminal öffnen können, etwa für `git`, Tests oder einen Dev-Server (`npm run dev`), ohne die App zu verlassen. Im Glossar heißt es **Shell**, in der Oberfläche „Terminal“.

Entschieden im Grilling vom 9. Dezember 2026.

## Entscheidungen

| # | Frage | Entscheidung |
|---|---|---|
| 1 | Wofür | Kurze Befehle und lange Prozesse (Dev-Server). Laufende Arbeit wird ernst genommen. |
| 2 | Wo | Kachel im Sessions-Raster, gleiche Größe und Vollbild wie eine Session, klar als Terminal gekennzeichnet. Im Reiter „Sessions“ der Seitenleiste eine eigene Gruppe „Terminals“. |
| 3 | Lebensdauer | So lange wie das Fenster (Fenster-Bereich). Das Neuladen des Fensters übersteht eine Shell: Der Hauptprozess hält sie und einen Puffer der letzten Ausgabe, der Renderer verbindet sich neu; kommt er nicht binnen 60 s zurück, endet sie (wie VS Code). Kein Fortsetzen nach einem Neustart der App. Geändert 2026-12-09 nach der Research [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Nr. 14; Ticket 48. |
| 4 | Knopf | Dritter ruhiger Knopf „Neues Terminal“ in der Karte „Neue Session“, neben „Mit Optionen“ und „Vorlage wählen …“. Geht auch ohne Claude Code (`sessionBlock` sperrt ihn nicht). Eigenes Kürzel und Menüeintrag. |
| 5 | Shell | Fest, als absoluter Pfad (wie VS Code): Windows `pwsh` aus dem `PATH` oder `Program Files`, sonst `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe`; macOS und Linux `$SHELL`, sonst `os.userInfo().shell`, sonst `/bin/zsh` bzw. `/bin/bash`, mit `-l`; `/bin/false` und `nologin` gelten als fehlend. Keine Auswahl, keine Einstellung. Präzisiert nach der Research, Nr. 6. |
| 6 | Ordner | Wurzel der Umgebung. Dazu im Explorer „Terminal hier öffnen“ für einen Ordner. Kein Dialog. |
| 7 | Begriff | Glossar „Shell“; Knopf „Neues Terminal“ / „New terminal“. |
| 8 | Zustand | Als Wort: *offen*; *beendet (Code n)* oder *beendet (Signal n)*, wenn die Shell selbst endete; ohne Code *von Minimap beendet*, *Verbindung verloren* und *Start gescheitert*. Kein Ort. Minimap erkennt, ob in der Shell gerade ein Programm läuft (Ticket 49); das steuert nur die Rückfragen und wird nicht angezeigt. Geändert 2026-12-09 nach der Research [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Nr. 8 und 13. |
| 9 | Beenden, Neuladen | Beenden der App und Schließen des Fensters nennen Shells, in denen gerade ein Programm läuft („2 Terminals werden geschlossen“), nur wenn es welche gibt. Ein Fenster, das ohne Session-Rückfrage schließt, fragt dann. Neuladen fragt nicht mehr nach Shells, sie überstehen es (3). Geändert 2026-12-09 mit 3 und 8. Eine Übergangs-Rückfrage beim Neuladen gibt es nicht: Ticket 48 kommt vor der Freigabe der Shell (entschieden 2026-12-10). |
| 10 | Nach `exit` | Code 0: Kachel und Feld verschwinden. Sonst bleiben sie mit dem Zustand aus 8, „Schließen“ und „Neu öffnen“ stehen. „Code n“ steht nur bei einem echten Ende mit Code. |
| 11 | Titel | Aus der Titel-Sequenz (OSC 0/2), sonst „Terminal“ plus Ordnername; darunter klein der Startordner. Ein Titel, der nur der Pfad einer `.exe` ist (Windows), gilt als leer. Kein Umbenennen. Präzisiert nach der Research, Nr. 7. |
| 12 | Einordnung | Im Raster als eigener Block hinter allen Session-Kacheln, untereinander nach Reihenfolge der Erstellung; die Sessions bleiben nach Status sortiert (geändert 2026-12-10 in der Triage von Ticket 42). Nicht in Status-Zählern, Filtern („braucht dich“), Benachrichtigungen, Kosten; nicht auf dem Canvas. |
| 13 | Umgebungsvariablen | Die normale Umgebung, auf allen Systemen bereinigt: ohne `ELECTRON_*`, `VSCODE_*`, `CLAUDECODE` und fremde Terminal-Kennungen (`TERM_PROGRAM` u. a.); `TERM=xterm-256color`, `COLORTERM=truecolor`, Locale-Rückfall wie bei den Terminals der Sessions (`LC_CTYPE=UTF-8` unter macOS, `C.UTF-8` unter Linux), wenn keine gesetzt ist (geändert 2026-12-10 in der Triage von Ticket 42). Ohne Claude-eigene Zusätze. Präzisiert nach der Research, Nr. 4 (Unix bereinigte bisher nichts). |
| 14 | Vorgehen | Tickets, dann Clickdummy, dann Umsetzung. |
| 15 | Prozessbaum | Schließen beendet den ganzen Baum. Windows: ein Job-Objekt je Shell im PTY-Helfer (natives Addon), weil node-pty mit der mitgelieferten ConPTY nur die Pseudokonsole schließt. Unix: SIGHUP an die Shell, nach 1 s SIGKILL an alle Prozesse ihrer Sitzung (Jobs liegen in eigenen Prozessgruppen); beim Beenden der App wartet sie bis 3 s. Bis das gebaut ist, sagt Ticket 43 nicht zu, dass kein Prozess überlebt. `terminal/25` ist Voraussetzung. Geändert 2026-12-09 nach der Research [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Nr. 2, 3 und 9. Das Job-Objekt kommt aus einem eigenen kleinen N-API-Addon im PTY-Helfer, nur für Windows, als Prebuild im Paket; kein Patch an node-pty (entschieden 2026-12-10). Der ganze Baum gilt für Shells; Session- und Start-Terminals beenden nur ihre Nachkommen (entschieden 2026-12-10). |
| 16 | Fokus | Öffnet wie eine neue Session, Schreibmarke sofort in der Shell. Keine Start-Schritte außer kurz „Terminal wird verbunden“. |
| 17 | Kürzel | Windows und Linux `Strg+Umschalt+``, macOS `⌃⇧`` (wie VS Code; `⌘⇧`` gehört macOS). Erkannt an der Lage der Taste (`Backquote`), nicht am Zeichen, damit es auf deutscher Tastatur geht. Menüeintrag unter „Neue Session“. Geändert 2026-12-09 nach der Research [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Nr. 1. |
| 18 | Umgebung wechseln | Schließt der Wechsel das Fenster (Startseite, Liste, Dialog: `openEnvironment` ohne `keepOrigin`), gilt die Rückfrage aus 9. Der Umschalter der Titelzeile lässt das Fenster offen; die Shells bleiben. Erst fragen, dann öffnen: Die Rückfrage kommt, bevor die neue Umgebung öffnet; Ablehnen lässt alles, wie es war, ohne zweites Fenster (entschieden 2026-12-10). |
| 19 | Gleiche Titel | Tragen mehrere Shells denselben Titel, bekommt jede ab der zweiten eine Nummer: „Terminal · src (2)“. Die Nummer bleibt, solange die Shell den Titel trägt; schließt eine, rücken die anderen nicht nach. Eine neue nimmt die kleinste freie Nummer. Entschieden am Clickdummy (Ticket 41). |
| 20 | Keine Erklärtexte | Kachel, Vollbild, Baum und Rückfragen tragen keine erklärenden Sätze („Endet mit dem Fenster“, „Letzte Ausgabe bleibt lesbar“, erklärende Tooltips). Rückfragen sagen es im Titel; eine Erklärung bleibt nur, wo die App sie heute schon hat („Die Sessions laufen weiter.“). Entschieden am Clickdummy (Ticket 41). |
| 21 | Shell in den Feldern | Mit den Feldern aus `app-rahmen/36` (Plan `app-rahmen/specs/felder.md`) gilt für Shells dasselbe wie für Sessions: Eine Shell steht in höchstens einem Feld; ein Klick auf ihre Kachel oder Zeile macht dieses Feld aktiv. Die Kopfzeile zeigt Terminal-Zeichen, Titel, Zustand als Wort, Shell und Startordner, rechts „Daneben“, Vergrößern (nur geteilt), ⋯ und ✕; bei einer beendeten Shell vorn „Neu öffnen“. ✕ in der Kopfzeile einer Shell schließt die Shell (mit Rückfrage, solange sie offen ist) und damit ihr Feld, auch ohne Teilung. An einer Session oder einem leeren Feld bleibt ✕ „Feld schließen“. `Strg+Umschalt+W` (`⌘⇧W`) tut dasselbe wie ✕. Das leere Feld bietet „Neues Terminal“. Kachel und Baum zeigen „in der Anordnung“ bzw. „im Feld“ auch für Shells. Wohin eine neue Shell kommt, regelt 22; das ersetzt in 16 „öffnet wie eine neue Session“. |
| 22 | Neues Feld statt Ersetzen | Was geöffnet wird und noch in keinem Feld steht, ersetzt nie das aktive Feld, sondern bekommt ein neues Feld rechts neben dem aktiven, das aktiv wird; ist rechts kein Platz für zwei Felder der Mindestgröße (240 × 160), kommt es darunter, auch wenn dort ebenfalls kein Platz ist; dann rollt die Anordnung wie schon heute: „Neues Terminal“, „Neue Session“, ein Klick auf Kachel oder Zeile im Baum und Dateien (normaler Klick im Explorer, `Cmd/Strg+P`). Ein leeres aktives Feld wird gefüllt. Ohne Anordnung öffnet es im Vollbild; eine geparkte Anordnung öffnet sich dabei. Das ändert die Regel aus `app-rahmen/36` (Plan `felder.md`, „ersetzt das aktive Feld“) auch für Sessions und Dateien; gebaut wird es mit diesem Feature in [35](../issues/35-neues-feld-statt-ersetzen.md). |
| 23 | Daneben: neu | Das Fenster „Session daneben öffnen“ zeigt vor den Sessions immer zwei Karten „Neue Session“ und „Neues Terminal“. Gewählt und mit einer Seite (Links, Rechts, Oben, Unten) bestätigt, startet dort eine neue Session bzw. öffnet eine neue Shell im neuen Feld an dieser Seite. Ohne Claude Code ist nur „Neue Session“ gesperrt. Der Modus für ein leeres Feld bleibt. Entschieden 2026-12-10 auf Wunsch des Nutzers; Ticket [56](../issues/56-daneben-neue-session-neues-terminal.md). |
| 24 | Ziehen in die Shell | Datei oder Ordner, auf das Terminal einer offenen Shell gezogen, fügt den absoluten Pfad ein, in der Schreibweise der Shell in Anführungszeichen (`pwsh`, `powershell`, `cmd`: `"…"` mit ihrem Schutz; `zsh`, `bash`, `sh`: `'…'` mit `'\''`; `fish`: `'…'` mit `\'` und `\\`, weil fish in `'…'` den Backslash liest), dahinter ein Leerzeichen, ohne Enter, wie Eingefügtes (Bracketed Paste, wenn die Shell es eingeschaltet hat); mehrere durch Leerzeichen getrennt. Aus dem Baum der App (Dateien und Ordner) und aus dem Dateimanager des Systems, auf allen Systemen, auch mehrere auf einmal (`api.pathOfFile`). Überall, wo das Terminal einer offenen Shell zu sehen ist: Feld und Kachel im Raster; eine beendete nimmt nichts an. Die Randzonen eines Feldes öffnen eine Datei weiter daneben, Ordner nie am Rand. Das Terminal einer Session bleibt, wie es ist (`@pfad`, Dateien von außen nur unter Windows). Entschieden 2026-12-11 auf Wunsch des Nutzers; Ticket [59](../issues/59-dateien-in-die-shell-ziehen.md). |

## Tickets

- [41](../issues/41-shell-clickdummy.md): Clickdummy
- [42](../issues/42-shell-oeffnen.md): Shell öffnen
- [43](../issues/43-shell-ende-und-schliessen.md): Ende und Schließen
- [44](../issues/44-shell-rueckfragen.md): Rückfragen beim Beenden, Neuladen und Schließen des Fensters
- [45](../issues/45-shell-gruppe-terminals.md): Gruppe „Terminals“ im Reiter „Sessions“
- [46](../issues/46-shell-kuerzel-menue-explorer.md): Kürzel, Menü und „Terminal hier öffnen“
- [47](../issues/47-shell-titel.md): Titel aus der Titel-Sequenz
- [35](../issues/35-neues-feld-statt-ersetzen.md): Neues Feld statt Ersetzen
- [48](../issues/48-shell-neuladen-ueberstehen.md): Shell übersteht das Neuladen des Fensters
- [49](../issues/49-shell-programm-erkennen.md): Erkennen, ob in der Shell ein Programm läuft
- [56](../issues/56-daneben-neue-session-neues-terminal.md): „Daneben“ bietet „Neue Session“ und „Neues Terminal“
- [59](../issues/59-dateien-in-die-shell-ziehen.md): Dateien und Ordner in die Shell ziehen

## Reihenfolge

Entschieden 2026-12-10: 42, 49, 43, 44, 48, dann 45, 46, 47 und 56 (vormals 50). `terminal/25` läuft parallel und blockiert nur 43, nicht 42. Die Shell geht erst mit 48 an Nutzer. 38, 39 und 40 laufen nebenher.

## Offen für später

- Persistenz über einen Neustart der App (tmux-artig).
- Wahl der Shell, Umbenennen, Ordner- oder Worktree-Wahl beim Öffnen.
