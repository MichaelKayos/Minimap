# Autopilot auf der Kommandozeile

Im Projekt nach `npm run build` mit `npx electron . autopilot <Ordner>` starten. Im installierten Paket direkt die ausführbare Datei aufrufen. Unter Windows in PowerShell `& 'C:\Pfad\zu\Minimap.exe' autopilot <Ordner> | Out-Host`, unter macOS `/Applications/Minimap.app/Contents/MacOS/Minimap autopilot <Ordner>`, unter Linux `./minimap autopilot <Ordner>` im entpackten Paket oder den Pfad zum AppImage einsetzen. Auf Linux ohne Display `--ozone-platform=headless` ergänzen.

```sh
minimap autopilot . --concurrency 2 --model opus --effort high --profile workspace --fetch 5m --review-limit 5 --time-limit 90m --json
```

Der Befehl läuft im Vordergrund. Strg+C beendet den Wächter, laufende Hintergrund-Sessions bleiben erhalten. Eine Fastlane kennt der Befehl nicht: Er hält nichts dafür an, und was die App angehalten hat, setzt erst sie fort. Schalter überschreiben die lokalen Einstellungen für diesen Lauf. Erst `--save` speichert die Werte. Die Gleichzeitigkeit liegt zwischen 1 und 4. Das Holintervall zählt Minuten, die Prüfbremse entfällt bei 0. `--time-limit` stoppt einen Lauf, der länger arbeitet, in Minuten von 10 bis 1440, ohne Angabe 120; abschalten lässt sich die Grenze nicht. `--profile` wählt das Profil des Wegs „Autopilot“ (`read-only`, `approval`, `workspace`; nie `full`), das alte `--permission-mode` gilt weiter und wird als Profil gelesen (cli-aufrufe Q45). Mit `--cleanup-merged` darf der Wächter gemergte eigene Worktrees aufräumen. Mit `--json` hat jede Zeile eine Formatversion (`version: 1`) und ein Ereignis (`event`).

Ist das Konto am Limit, meldet der Befehl `limited`, mit `until` (Millisekunden seit 1970), wenn der Zeitpunkt bekannt ist, und startet keine Tickets. Danach geht es von selbst weiter. Ohne `until` wartet er, bis der Befehl neu gestartet wird. Ohne Fenster fragt Minimap kein Kontingent ab: Ein Limit von Claude Code kennt der Befehl nur, wenn es vorher schon gemerkt war.

Braucht das Konto den Nutzer, während der Befehl läuft, meldet er `auth` und startet keine Tickets: ohne `account` ist es abgemeldet, sonst steht dort der Grund. Er prüft das Konto alle fünf Minuten und macht von selbst weiter, sobald es wieder geht.

## Start prüfen

`minimap autopilot <Ordner> --check` prüft nur. Ohne Ordner gilt beim Prüfen das aktuelle Verzeichnis. Ein fehlender Upstream lässt lokale Arbeit zu. Bei einem verknüpften Branch fragt Minimap dessen Stand mit `git ls-remote` ab. Das Vertrauen liest Minimap aus der Projektliste in `.claude.json`. Fehlt der Eintrag, das Hauptrepository einmal in Claude Code öffnen und dort die Vertrauensfrage beantworten.

| Exitcode | Bedeutung |
| --- | --- |
| 0 | Startprüfung erfolgreich oder durch Strg+C beendet |
| 1 | Ordner oder Dienst nicht verfügbar |
| 2 | Ungültige Argumente |
| 3 | Git fehlt oder ist zu alt |
| 4 | Claude Code nicht gefunden |
| 5 | Claude Code nicht angemeldet, oder das Standardkonto des Ordners fehlt, ist doppelt eingetragen oder nicht erreichbar (mit `--json` steht der Grund unter `account`) |
| 6 | Vertrauen nicht bestätigt |
| 7 | Upstream nicht erreichbar |
| 8 | Ordner gesperrt |

## Status lesen

`minimap autopilot status <Ordner>` zeigt lokale Einstellungen, Sperre und die letzten Läufe. Für Skripte liefert `--json` ein Objekt mit `version`, `root`, `config`, `locked` und `runs`. Der gespeicherte Schalter kann aus sein, obwohl ein Prozess die Sperre hält. Der Status braucht weder eine laufende App noch einen angemeldeten Anbieter.
