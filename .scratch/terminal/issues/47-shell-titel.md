# 47: Shell: Titel aus der Titel-Sequenz

**What to build:** Setzt die Shell oder ein Programm darin einen Titel (OSC 0/2), zeigt die Kachel ihn; sonst heißt sie „Terminal“ plus Ordnername. Darunter steht klein der Startordner.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidungen 11 und 19.

## Abnahmekriterien

- [ ] Ohne Titel-Sequenz: „Terminal · <Ordnername>“ / „Terminal · <folder name>“.
- [ ] Ein Titel, der nur der Pfad einer `.exe` ist, gilt als leer (Windows, Test).
- [ ] Mit OSC 0 oder OSC 2: Der gesetzte Titel ersetzt ihn, in Kachel und in der Gruppe „Terminals“ (sobald 45 da ist); ein leerer Titel fällt auf den Standard zurück.
- [ ] Der Startordner steht relativ zur Umgebung unter dem Titel.
- [ ] Gleiche Titel bekommen ab der zweiten Shell eine Nummer („Terminal · src (2)“); die Nummer bleibt, solange die Shell den Titel trägt, eine neue nimmt die kleinste freie (Entscheidung 19, Test).
- [ ] Sehr lange oder schnell wechselnde Titel lassen die Kachel nicht springen (gekürzt, höchstens ein Wechsel je Bild).
- [ ] Test für die Wahl des Titels.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
- 2026-12-10, Triage: Gebaut auf dem Stand von 42 (`b42bbdc9`) zusammen mit 45 und 46. Geprüft unter Windows 11 mit node-pty und ConPTY: `powershell.exe` 5.1 setzt beim Start OSC 0 mit dem vollen Pfad (`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`) und ändert ihn bei `cd` nicht; `cmd.exe` ebenso. `pwsh` ist auf dem Rechner nicht installiert, also ungeprüft. Darum gilt jeder Titel als leer, der nur ein absoluter Windows-Pfad auf `.exe` ist (Groß- und Kleinschreibung egal), nicht nur der Pfad der gestarteten Shell.
- 2026-12-10, Triage: Die Nummer (Entscheidung 19) hängt an einem sprachneutralen Schlüssel für das, was der Titel zeigt: den gesetzten Titel oder den gezeigten Ordnernamen (der letzte Teil des Ordners aus „Terminal hier öffnen“, in der Wurzel der Name der Umgebung). So zählen `src` und `lib/src` als gleich, eine Shell bekommt vor der Antwort des Hauptprozesses keine zweite Nummer, und ein Wechsel der Sprache nummeriert nicht neu. Ändert eine Shell ihren Titel, gibt sie ihre Nummer frei. Titel werden von Steuerzeichen befreit, auf 200 Zeichen gekürzt und höchstens einmal je Bild übernommen. Unter dem Titel steht der Startordner als „<Umgebung>/<Ordner>“ wie im Clickdummy.
