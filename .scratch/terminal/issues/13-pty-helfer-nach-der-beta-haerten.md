# 13: PTY-Helfer nach der Beta härten

**Früher:** `feinschliff/02`

**What to build:** Ein einzelnes Terminal kann den gemeinsamen Helfer nicht mehr beenden, und wenn der Helfer doch endet, steht der Grund im Protokoll. Befunde B1, B3, B4, B6 bis B10.

1. **Kein `kill` mit PID 0** (B1): In `windows-pty-host.ts` vor `process.kill(pid)` prüfen, dass `pid > 0`. Bei 0 das eine `pty.kill()` nachholen, falls noch nicht geschehen. Zuerst an der installierten Beta belegen, dass `pty.pid` vor dem Start 0 ist.
2. **Gescheiterter Start sichtbar** (B4): Ein `exit` vor der ersten Ausgabe wird zu einer eigenen Meldung an die Oberfläche und einer Zeile im Protokoll. Der Satz in ADR 0006 zur unveränderten Schnittstelle wird berichtigt.
3. **DA1 im Helfer beantworten** (B6): Die Abfrage `ESC[c` im ersten Stück beantwortet der Helfer sofort und reicht sie nicht weiter. „Erste Ausgabe“ ist danach die erste Ausgabe von `claude`. Die 150 ms und die Logik für die späte Antwort entfallen, wenn das trägt. Mit dem ConPTY der Beta messen.
4. **Grund im Protokoll** (B3): Helfer mit `stdio: 'pipe'` starten, das Ende von stderr beim Ende des Helfers protokollieren. `uncaughtException` im Helfer schickt eine Nachricht `fatal` mit Stack. `open-failed` protokollieren. Verschluckte Fehler bei `write`, `resize`, `kill` zählen und beim Ende nennen.
5. **Hängender Helfer** (B7): Läuft der Start eines Terminals in die 30 s, wird der Helfer beendet. Der normale Weg „Verbindung verloren“ greift dann für alle.
6. **Liste je Helfer** (B8): Die Zuordnung der Terminals gehört zur Instanz des Helfers.
7. **Rückfall** (B10): Auch `OpenConsole.exe` prüfen. Den Rückfall einmal echt auslösen (DLL im Paket umbenennen).

**Blocked by:** technik/24

**Status:** resolved

- [x] Unit-Test im Helfer mit `pid: 0`: „force“ beendet den Helfer nicht
- [x] Unit-Test: `exit` vor erster Ausgabe ergibt die Meldung „Start gescheitert“ mit Code
- [x] Mit echtem `claude`: Start der PTY bis zur ersten Ausgabe von `claude`, zehnmal gemessen, unter „Comments“. Nie die 3 s Wartezeit
- [x] Helfer von Hand beendet (Task-Manager): `main.log` nennt Code und Grund, alle Terminals melden „Verbindung verloren“
- [x] Rückfall ohne mitgeliefertes ConPTY einmal echt gelaufen, Ergebnis unter „Comments“
- [x] Unter macOS ändert sich nichts: `node-pty` läuft dort weiter im Hauptprozess, Test hält das fest
- [x] ADR 0006 beschreibt den asynchronen Start

## Comments

- B1 stammt aus dem Lesen des veröffentlichten Pakets, nicht aus einem Lauf. Stimmt es nicht, entfällt Punkt 1 mit Notiz.
- 2026-12-04, B1 belegt: In der Beta ist `_innerPid` 0, bis `ready_datapipe` kommt (`windowsPtyAgent.js`, `windowsTerminal.js`). `node -e "process.kill(0)"` beendet unter Windows den eigenen Prozess still (Exit 1). „force“ mit PID 0 hätte also den Helfer beendet. Jetzt: `process.kill` nur mit PID über 0, sonst das eine `pty.kill()`.
- **Abweichung bei DA1 (Punkt 3):** Die Abfrage steht unter der Beta nicht im ersten Stück. Gemessen mit `claude attach`: erst `ESC[1t`, dann `ESC[c ESC[?1004h ESC[?9001h`, dann `claude`. Ohne Antwort kam `claude` in drei Läufen erst nach rund 3,5 s, mit sofortiger Antwort nach 0,3 bis 0,7 s. Der Helfer hält darum diesen Vorspann zurück (nur genau diese vier Folgen), beantwortet DA1 darin sofort, nimmt die Abfrage heraus und schickt den Rest mit der ersten Ausgabe von `claude`. Spätere Abfragen von `claude` selbst gehen wie bisher durch. Die 150 ms und die späte Antwort sind entfallen.
- Gescheiterter Start: Endet der Prozess vor seiner ersten Ausgabe mit Code ungleich 0 und ohne `kill`, schickt der Helfer `start-failed`; im Terminal steht „Das Terminal konnte nicht gestartet werden (Code …).“, im Protokoll „Terminal-Start gescheitert“.
- Messung mit echtem `claude` 2.1.336 in `D:\Projects\test`, `scripts/measure-pty-start.mjs`, je 10 Anhängen an eine Session nach einem Anhängen zum Aufwärmen. Satz 1: 5257, 1572, 1019, 1002, 841, 1466, 1301, 1343, 863, 1115 ms (Median 1301). Satz 2: 3411, 1652, 1169, 531, 447, 414, 462, 321, 336, 340 ms (Median 462). DA1 wurde in jedem Lauf im Vorspann beantwortet, es gab keine Wartezeit des ConPTY. Die langen ersten Läufe kommen von der frischen Session, nicht vom ConPTY: Sie sind in beiden Sätzen nur am Anfang da und fallen dann; ohne Antwort dagegen dauerte jeder Lauf über 3,5 s.
- Helfer im laufenden Paket beendet (`Stop-Process` auf den Dienst „Minimap ConPTY“, wie im Task-Manager), zwei Sessions offen: Beide Kacheln zeigten „Die Terminalverbindung ist abgebrochen.“, `main.log`: `ConPTY-Helfer unerwartet beendet`, `Code 4294967295, 2 Terminals`, danach neu gestartet. Von außen beendet gibt es keinen weiteren Grund: stderr war leer. Der Code steht ohne Vorzeichen da (−1).
- Rückfall: `conpty.dll` im Paket umbenannt, App gestartet, Umgebung geöffnet. Beide Terminals zeigten ihr Bild, kein `OpenConsole.exe` lief, `main.log`: `"conpty":"eingebaut"` mit dem fehlenden Pfad. Danach zurückbenannt, Paketprüfung grün. Der Helfer prüft jetzt `conpty.dll` und `OpenConsole.exe`.
- Neu im Protokoll: Ausnahme im Helfer (`fatal` mit Stack), Ende von stderr beim Absturz (bis 2000 Zeichen), `open-failed`, verschluckte Fehler je Terminal beim Ende. Hängt ein Start 30 s, endet der Helfer; danach greift „Verbindung verloren“. Die Terminals gehören jetzt zur Instanz des Helfers.
- macOS: `app/pty-spawner.ts` mit Test; dort gibt es keinen Helfer. Nichts unter `adapters/platform/darwin*` geändert.
- `npm run check` grün (679 Tests), E2E 59/59 und 2/2.
