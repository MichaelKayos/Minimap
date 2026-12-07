# 17: Den ausgelieferten Stand messen

**Früher:** `feinschliff/24`

**What to build:** Für die paketierte App, so wie sie nach diesem Plan ist, gibt es eine Aufzeichnung, und die Zielwerte aus `terminal/specs/windows-terminal.md` Abschnitt 6 haben eine Spalte „Nachher“. Befund Q2.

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

**Blocked by:** 13, 14, 15

**Status:** ready-for-human — Luis misst mit zehn Sessions auf einem Rechner mit genug freiem Speicher (Hauptschleife, Speicher nach zehn Minuten), die App aus dem Explorer gestartet

- [ ] Alle zehn Größen gemessen, Tabelle mit Mittel und schlechtestem Wert unter „Comments“, Aufzeichnungen liegen unter `../technik/assets/feinschliff/`
- [x] `terminal/specs/windows-terminal.md` Abschnitt 6 hat die Spalte „Nachher“. Wo ein Ziel verfehlt ist, steht es dort offen, mit Grund
- [x] Die offenen Mess-Kriterien in `sessions/28`, `terminal/09`, `terminal/10` und Kriterium 4 in `/10` sind abgehakt oder mit Zahl als verfehlt notiert
- [x] Alle für die Messung angelegten Sessions sind beendet (`claude agents --json` zeigt keine in `D:\Projects\test`)

## Comments

- Gemessen 4. Dezember 2026 auf Maschine 1 (Windows 11, 8 GB), `dist/win-unpacked/Minimap.exe` aus `npm run build:win` auf `4c60fac`, echtes `claude` in `D:\Projects\test`, Diagnose-Aufzeichnung der App (Menü Hilfe). Gesteuert über CDP und den Inspector des Hauptprozesses (`../technik/assets/feinschliff/24-messung/m24.mjs`), ausgewertet mit `a24.mjs`. Aufzeichnungen und Messlauf: `../technik/assets/feinschliff/24-messung/` (nur `operations.jsonl`; die Chromium-Spuren mit je rund 19 MB liegen nicht im Repo).
- **Abweichungen vom Weg im Ticket:**
  - Nicht aus dem Explorer gestartet, sondern mit `Start-Process` und einer Umgebung ohne `WT_*`, `VSCODE_*`, `CLAUDE*`, `TERM*`, `ELECTRON_*`, `NODE_OPTIONS` (wie aus dem Explorer). Zugriff auf den Explorer hat dieser Agent nicht.
  - Mit `--disable-features=CalculateNativeWinOcclusion`: Ohne liefert Chromium im verdeckten Fenster keine Bilder, und die Zeit bis zum Bild wäre die Zeit, bis jemand das Fenster ansieht.
  - Ziehen am Fensterrand über `setBounds` im Hauptprozess (60 Hz angefordert, 288 Schritte in 10 s), nicht mit der Maus.
  - Speicher über `app.getAppMetrics()` und CIM statt Task-Manager.
  - Zehn Minuten mit zehn Sessions nicht gehalten (siehe unten), stattdessen zehn Minuten mit fünf.

| Messgröße | Läufe | Mittel | Schlechtester | Ziel (`terminal/specs/windows-terminal.md` 6) |
|---|---|---|---|---|
| Klick auf „Neue Session“ bis der Rahmen steht (`minimap.sessions.new-frame`) | 19 | 21 ms | 43 ms | unter 100 ms: erreicht |
| Klick bis fertiges Bild, Dienst läuft schon | 13 (ohne die zwei Läufe, die den Dienst erst weckten: 6,1 s und 8,0 s, und ohne den gescheiterten) | 1,9 s | 2,4 s | – |
| Klick bis fertiges Bild, Kaltstart (Dienst vorher beendet, endet rund 6 s nach `claude stop`) | 3 | 6,1 s | 7,3 s | – |
| Start der PTY bis zur ersten Ausgabe von `claude` (`terminal:first-output`) | 102 | 534 bis 622 ms (Median 348 bis 365 ms) | 7,3 s | unter 300 ms: **verfehlt**, Rest liegt in `claude attach` |
| davon ConPTY (`terminal:conpty-start`) | 102 | 22 bis 41 ms | 551 ms | – |
| Größenänderungen an die PTY beim Ziehen (10 s) | 7 Terminals | 1 je Terminal mitten im Ziehen, 1 am Ende | 1 je Sekunde | höchstens eine je 100 ms: erreicht |
| Größenänderung direkt nach dem Anhängen | 7 × Öffnen mit 10 Sessions | 0 | 0 | keine: erreicht |
| Hauptprozess beim Öffnen einer Umgebung mit zehn Sessions | 107 s | p99 im Mittel 80 ms; 80 % der Sekunden unter 50 ms | 1007 ms | 99 % unter 50 ms: **verfehlt**, Speicher des Rechners erschöpft |
| Session im Vollbild bedienbar, während neun andere anhängen | 7 | 1,2 s | 2,0 s | nicht später als vorher (3,0 bis 4,9 s): erreicht |
| Hilfsprozesse für Terminals | 7 Terminals | 1 Hilfsprozess „Minimap ConPTY“, 63 bis 138 MB (165 bis 257 MB privat); dazu je Terminal `OpenConsole.exe` (12 MB) und `claude attach` (80 MB) | – | einer: erreicht |
| Speicher Hauptprozess und Oberfläche über zehn Minuten | 5 Sessions (zehn erschöpften den Rechner) | Anfang: Hauptprozess 175 MB (176 MB privat), Oberfläche 131 MB (96 MB privat), Helfer 63 MB (257 MB privat) | nach 10 min: Hauptprozess 202 MB (177 MB privat), Oberfläche 122 MB (91 MB privat), Helfer 44 MB (245 MB privat); privat kein Wachstum | – |

- **Zehn Sessions erschöpfen diesen Rechner.** Beim Öffnen mit zehn Sessions war der Zusagespeicher fast voll: 919 MB frei von 22 GB, 855 MB RAM frei von 8 GB; 44 `claude.exe` (die zehn Hintergrund-Sessions, ihre `claude attach`, der Dienst, dazu die Sessions dieses Agenten und der Desktop-App) hielten zusammen 11 GB Zusagen. Minimap selbst rund 0,8 GB. In dieser Zeit: `claude attach` endete mit 0xC0000409 (Start 10 von 11 gescheitert, die Kachel zeigte „Claude Code konnte nicht geladen werden“ mit „Erneut versuchen“), `claude agents --json` scheiterte mehrfach mit 0xC0000409 und einmal mit Exit-Code 3, einmal scheiterte `new Worker` im Hauptprozess mit `EINVAL`, `dwm.exe` stürzte ab (15:45:26). Minimap blieb bedienbar und meldete jeden Fehler im Protokoll. Nach `claude stop` der zehn waren 8,8 GB frei. Die Hauptschleife und die Ausreißer der ersten Ausgabe sind darum hier nicht sauber messbar; das Ergebnis aus `terminal/09` (100 % unter 50 ms ohne Engpass) ist am Paket weder bestätigt noch widerlegt.
- Neu gefunden, nicht behoben: Scheitert `new Worker` (hier `EINVAL` bei vollem Speicher), meldet die Statusabfrage den Fehler und versucht es beim nächsten Takt neu. Das ist das gewünschte Verhalten, nur der Text „EINVAL“ ist für Menschen nichtssagend; er steht nur im Protokoll.
- Alle Sessions der Messung beendet (zehn, danach die fünf des Speicherlaufs): `claude agents --json` zeigte danach keine Hintergrund-Session in `D:\Projects\test`.
- Kriterium 1 nicht abgehakt: Alle zehn Größen haben Zahlen, aber zwei nicht unter den Bedingungen des Tickets (nicht aus dem Explorer gestartet; Speicher über zehn Minuten nur mit fünf Sessions). Kriterium 3: `sessions/28` Rahmen abgehakt, `/07` „bedienbar“ abgehakt und Hauptschleife mit Zahl als verfehlt notiert, `/08` ConPTY-Start mit Zahl notiert (einmal 18 ms langsamer), `/10` Kriterium 4 mit Zahlen notiert.
- Gebündelt (6. Dezember 2026): Die Messung ist Teil von [Zehn Sessions auf einem Rechner mit genug Speicher messen](19-zehn-sessions-mit-genug-speicher-messen.md) und wird hier abgehakt.
