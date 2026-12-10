# Shell: „Neues Terminal“ neben „Neue Session“

Neben einer neuen Claude-Session soll man in einer Umgebung auch ein einfaches Terminal öffnen können, etwa für `git`, Tests oder einen Dev-Server (`npm run dev`), ohne die App zu verlassen. Im Glossar heißt es **Shell**, in der Oberfläche „Terminal“.

Entschieden im Grilling vom 9. Dezember 2026.

## Entscheidungen

| # | Frage | Entscheidung |
|---|---|---|
| 1 | Wofür | Kurze Befehle und lange Prozesse (Dev-Server). Laufende Arbeit wird ernst genommen. |
| 2 | Wo | Kachel im Sessions-Raster, gleiche Größe und Vollbild wie eine Session, klar als Terminal gekennzeichnet. Im Reiter „Sessions“ der Seitenleiste eine eigene Gruppe „Terminals“. |
| 3 | Lebensdauer | Nur so lange wie das Fenster (Fenster-Bereich). Keine Persistenz, kein Fortsetzen nach Neuladen oder Neustart. |
| 4 | Knopf | Dritter ruhiger Knopf „Neues Terminal“ in der Karte „Neue Session“, neben „Mit Optionen“ und „Vorlage wählen …“. Geht auch ohne Claude Code (`sessionBlock` sperrt ihn nicht). Eigenes Kürzel und Menüeintrag. |
| 5 | Shell | Fest: Windows `pwsh`, wenn auf dem `PATH`, sonst `powershell`; macOS und Linux die Login-Shell aus `$SHELL`. Keine Auswahl, keine Einstellung. |
| 6 | Ordner | Wurzel der Umgebung. Dazu im Explorer „Terminal hier öffnen“ für einen Ordner. Kein Dialog. |
| 7 | Begriff | Glossar „Shell“; Knopf „Neues Terminal“ / „New terminal“. |
| 8 | Zustand | Nur *offen* und *beendet (Code n)*, als Wort. Kein Ort. Keine Erkennung von Kindprozessen. |
| 9 | Beenden, Neuladen | Die Dialoge nennen offene Shells eigens („2 Terminals werden geschlossen“), nur wenn es welche gibt. Ein Fenster, das ohne Session-Rückfrage schließt, fragt bei offenen Shells. |
| 10 | Nach `exit` | Code 0: Die Kachel verschwindet. Sonst bleibt sie mit „beendet (Code n)“, „Schließen“ und „Neu öffnen“ stehen. |
| 11 | Titel | Aus der Titel-Sequenz (OSC 0/2), sonst „Terminal“ plus Ordnername; darunter klein der Startordner. Kein Umbenennen. |
| 12 | Einordnung | Im Raster nach Reihenfolge der Erstellung zwischen den Sessions. Nicht in Status-Zählern, Filtern („braucht dich“), Benachrichtigungen, Kosten; nicht auf dem Canvas. |
| 13 | Umgebungsvariablen | Die normale Umgebung, bereinigt wie für `claude` (`terminal/06`), ohne Claude-eigene Zusätze. |
| 14 | Vorgehen | Tickets, dann Clickdummy, dann Umsetzung. |
| 15 | Prozessbaum | Schließen beendet den ganzen Baum (Windows: Job-Objekt, Unix: Prozessgruppe). `terminal/25` wird vorgezogen und ist Voraussetzung. |
| 16 | Fokus | Öffnet wie eine neue Session, Schreibmarke sofort in der Shell. Keine Start-Schritte außer kurz „Terminal wird verbunden“. |
| 17 | Kürzel | `Strg+Umschalt+`` / `⌘+Umschalt+`` (wie VS Code), Menüeintrag unter „Neue Session“. |
| 18 | Umgebung wechseln | Schließt der Wechsel das Fenster (Startseite, Liste, Dialog: `openEnvironment` ohne `keepOrigin`), gilt die Rückfrage aus 9. Der Umschalter der Titelzeile lässt das Fenster offen; die Shells bleiben. |
| 19 | Gleiche Titel | Tragen mehrere Shells denselben Titel, bekommt jede ab der zweiten eine Nummer: „Terminal · src (2)“. Die Nummer bleibt, solange die Shell den Titel trägt; schließt eine, rücken die anderen nicht nach. Eine neue nimmt die kleinste freie Nummer. Entschieden am Clickdummy (Ticket 28). |
| 20 | Keine Erklärtexte | Kachel, Vollbild, Baum und Rückfragen tragen keine erklärenden Sätze („Endet mit dem Fenster“, „Letzte Ausgabe bleibt lesbar“, erklärende Tooltips). Rückfragen sagen es im Titel; eine Erklärung bleibt nur, wo die App sie heute schon hat („Die Sessions laufen weiter.“). Entschieden am Clickdummy (Ticket 28). |
| 21 | Shell in den Feldern | Mit den Feldern aus `app-rahmen/36` (Plan `app-rahmen/specs/felder.md`) gilt für Shells dasselbe wie für Sessions: Eine Shell steht in höchstens einem Feld; ein Klick auf ihre Kachel oder Zeile macht dieses Feld aktiv. Die Kopfzeile zeigt Terminal-Zeichen, Titel, Zustand als Wort, Shell und Startordner, rechts „Daneben“, Vergrößern (nur geteilt), ⋯ und ✕; bei einer beendeten Shell vorn „Neu öffnen“. ✕ in der Kopfzeile einer Shell schließt die Shell (mit Rückfrage, solange sie offen ist) und damit ihr Feld, auch ohne Teilung. An einer Session oder einem leeren Feld bleibt ✕ „Feld schließen“. `Strg+Umschalt+W` (`⌘⇧W`) tut dasselbe wie ✕. Das leere Feld bietet „Neues Terminal“. Kachel und Baum zeigen „in der Anordnung“ bzw. „im Feld“ auch für Shells. Wohin eine neue Shell kommt, regelt 22; das ersetzt in 16 „öffnet wie eine neue Session“. |
| 22 | Neues Feld statt Ersetzen | Was geöffnet wird und noch in keinem Feld steht, ersetzt nie das aktive Feld, sondern bekommt ein neues Feld rechts neben dem aktiven, das aktiv wird; ist rechts kein Platz für zwei Felder der Mindestgröße (240 × 160), kommt es darunter, auch wenn dort ebenfalls kein Platz ist; dann werden die Felder kleiner als die Mindestgröße: „Neues Terminal“, „Neue Session“, ein Klick auf Kachel oder Zeile im Baum und Dateien (normaler Klick im Explorer, `Cmd/Strg+P`). Ein leeres aktives Feld wird gefüllt. Ohne Anordnung öffnet es im Vollbild; eine geparkte Anordnung öffnet sich dabei. Das ändert die Regel aus `app-rahmen/36` (Plan `felder.md`, „ersetzt das aktive Feld“) auch für Sessions und Dateien; gebaut wird es mit diesem Feature in [35](../issues/35-neues-feld-statt-ersetzen.md). |

## Tickets

- [28](../issues/28-shell-clickdummy.md): Clickdummy
- [29](../issues/29-shell-oeffnen.md): Shell öffnen
- [30](../issues/30-shell-ende-und-schliessen.md): Ende und Schließen
- [31](../issues/31-shell-rueckfragen.md): Rückfragen beim Beenden, Neuladen und Schließen des Fensters
- [32](../issues/32-shell-gruppe-terminals.md): Gruppe „Terminals“ im Reiter „Sessions“
- [33](../issues/33-shell-kuerzel-menue-explorer.md): Kürzel, Menü und „Terminal hier öffnen“
- [34](../issues/34-shell-titel.md): Titel aus der Titel-Sequenz
- [35](../issues/35-neues-feld-statt-ersetzen.md): Neues Feld statt Ersetzen

## Offen für später

- Persistenz über Neuladen und Neustart (tmux-artig).
- Wahl der Shell, Umbenennen, Ordner- oder Worktree-Wahl beim Öffnen.
- Erkennen, ob in der Shell gerade ein Kindprozess läuft.
