# 11: Status und Ort live

**Früher:** `session-app/22`

**What to build:** Jede Kachel zeigt live ihren **Status** (*braucht dich*, *frei*, *läuft*, *beendet*) und ihren **Ort** (*App*, *Terminal*, *Hintergrund*, *nirgends*). Die Statusfarben gelten überall, auch auf der Startseite. [Spezifikation](../specs/session-app.md) Abschnitt 3.2, 5.1, 5.2, 5.3 und 6.

**Blocked by:** 10 (Sessions im Raster)

**Status:** resolved

- [x] `claude agents --json` wird alle 2 Sekunden in der Login-Shell abgefragt
- [x] Status-Zuordnung: `waiting` → *braucht dich*, `busy` → *läuft* (beide sofort), `idle` → *frei* erst nach mindestens 5 Sekunden am Stück, nicht gelistet → *beendet*
- [x] Ort-Zuordnung: `kind: interactive` → *Terminal*, `kind: background` → *Hintergrund*, nicht gelistet → *nirgends* (*App* folgt in Ticket 23)
- [x] Rahmenfarben und Zusätze wie in Abschnitt 6 (Orange leuchtet, Blau pulsiert, Grau blasser); Status steht immer auch als Wort da
- [x] Ort steht als kleines Wort unten auf der Kachel; kein Kennzeichen „extern“
- [x] Zählzeile über dem Raster mit vier Zahlen in den Statusfarben
- [x] Startseiten-Karte zeigt die Zahl der Sessions und die dringendste Statusfarbe (Orange vor Grün vor Blau)
- [x] Ein Statuswechsel ändert die Reihenfolge im Raster nicht
  > **Überholt durch [Raster nach Status sortieren](23-raster-nach-status-sortieren.md):** Ein Statuswechsel rückt die Kachel jetzt an ihre neue Stelle.

## Comments

### Beim Abschluss nachgetragen (2026-12-01)

- Geprüft beim Bau in der gebauten App, die Statuswerte überwiegend nachgestellt. Mit einer echten Hintergrund-Session geprüft: Felder bei *braucht dich* und Verschwinden nach `claude stop`.
- *frei* gilt ab der vierten Abfrage (etwa 6 Sekunden), damit die 5 Sekunden eingehalten werden.
