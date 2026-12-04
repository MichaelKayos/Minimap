# 24: Den ausgelieferten Stand messen

**What to build:** Für die paketierte App, so wie sie nach diesem Plan ist, gibt es eine Aufzeichnung, und die Zielwerte aus `windows-terminal/spec.md` Abschnitt 6 haben eine Spalte „Nachher“. Befund Q2.

Gemessen wird `dist/win-unpacked/Minimap.exe`, aus dem Explorer gestartet, mit echtem `claude` in `D:\Projects\test`, mit der Diagnose-Aufzeichnung der App.

| Messgröße | Wie |
|---|---|
| Klick auf „Neue Session“ bis der Rahmen steht | Spur `minimap.sessions.new-frame`, zehn Starts |
| Klick bis fertiges Bild, Dienst läuft schon | zehn Starts |
| Klick bis fertiges Bild, Kaltstart | drei Starts, Dienst vorher beendet (Weg aus Ticket 04) |
| Start der PTY bis zur ersten Ausgabe von `claude` | nach Ticket 02 ohne die DA1-Abfrage |
| Größenänderungen an die PTY beim Ziehen am Fensterrand | zehn Sekunden ziehen, Zahl je Sekunde |
| Größenänderung direkt nach dem Anhängen | zehn Sessions öffnen, zählen |
| Hauptprozess beim Öffnen einer Umgebung mit zehn Sessions | Anteil der Schleifen unter 50 ms, längste Schleife |
| Zeit, bis die Session im Vollbild bedienbar ist, während neun andere anhängen | fünf Läufe |
| Hilfsprozesse für Terminals und ihr Speicher | Task-Manager |
| Speicher von Hauptprozess und Oberfläche mit zehn Sessions nach zehn Minuten | Task-Manager, Anfang und Ende |

Die zehn Sessions für die Messung legt ein kleines Skript an und beendet sie danach wieder.

**Blocked by:** 02, 07, 08

**Status:** ready-for-agent

- [ ] Alle zehn Größen gemessen, Tabelle mit Mittel und schlechtestem Wert unter „Comments“, Aufzeichnungen liegen unter `assets/`
- [ ] `windows-terminal/spec.md` Abschnitt 6 hat die Spalte „Nachher“. Wo ein Ziel verfehlt ist, steht es dort offen, mit Grund
- [ ] Die offenen Mess-Kriterien in `windows-terminal/06`, `/07`, `/08` und Kriterium 4 in `/10` sind abgehakt oder mit Zahl als verfehlt notiert
- [ ] Alle für die Messung angelegten Sessions sind beendet (`claude agents --json` zeigt keine in `D:\Projects\test`)

## Comments

