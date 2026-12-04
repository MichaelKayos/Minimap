# 02: PTY-Helfer nach der Beta härten

**What to build:** Ein einzelnes Terminal kann den gemeinsamen Helfer nicht mehr beenden, und wenn der Helfer doch endet, steht der Grund im Protokoll. Befunde B1, B3, B4, B6 bis B10.

1. **Kein `kill` mit PID 0** (B1): In `windows-pty-host.ts` vor `process.kill(pid)` prüfen, dass `pid > 0`. Bei 0 das eine `pty.kill()` nachholen, falls noch nicht geschehen. Zuerst an der installierten Beta belegen, dass `pty.pid` vor dem Start 0 ist.
2. **Gescheiterter Start sichtbar** (B4): Ein `exit` vor der ersten Ausgabe wird zu einer eigenen Meldung an die Oberfläche und einer Zeile im Protokoll. Der Satz in ADR 0006 zur unveränderten Schnittstelle wird berichtigt.
3. **DA1 im Helfer beantworten** (B6): Die Abfrage `ESC[c` im ersten Stück beantwortet der Helfer sofort und reicht sie nicht weiter. „Erste Ausgabe“ ist danach die erste Ausgabe von `claude`. Die 150 ms und die Logik für die späte Antwort entfallen, wenn das trägt. Mit dem ConPTY der Beta messen.
4. **Grund im Protokoll** (B3): Helfer mit `stdio: 'pipe'` starten, das Ende von stderr beim Ende des Helfers protokollieren. `uncaughtException` im Helfer schickt eine Nachricht `fatal` mit Stack. `open-failed` protokollieren. Verschluckte Fehler bei `write`, `resize`, `kill` zählen und beim Ende nennen.
5. **Hängender Helfer** (B7): Läuft der Start eines Terminals in die 30 s, wird der Helfer beendet. Der normale Weg „Verbindung verloren“ greift dann für alle.
6. **Liste je Helfer** (B8): Die Zuordnung der Terminals gehört zur Instanz des Helfers.
7. **Rückfall** (B10): Auch `OpenConsole.exe` prüfen. Den Rückfall einmal echt auslösen (DLL im Paket umbenennen).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Unit-Test im Helfer mit `pid: 0`: „force“ beendet den Helfer nicht
- [ ] Unit-Test: `exit` vor erster Ausgabe ergibt die Meldung „Start gescheitert“ mit Code
- [ ] Mit echtem `claude`: Start der PTY bis zur ersten Ausgabe von `claude`, zehnmal gemessen, unter „Comments“. Nie die 3 s Wartezeit
- [ ] Helfer von Hand beendet (Task-Manager): `main.log` nennt Code und Grund, alle Terminals melden „Verbindung verloren“
- [ ] Rückfall ohne mitgeliefertes ConPTY einmal echt gelaufen, Ergebnis unter „Comments“
- [ ] Unter macOS ändert sich nichts: `node-pty` läuft dort weiter im Hauptprozess, Test hält das fest
- [ ] ADR 0006 beschreibt den asynchronen Start

## Comments

- B1 stammt aus dem Lesen des veröffentlichten Pakets, nicht aus einem Lauf. Stimmt es nicht, entfällt Punkt 1 mit Notiz.
