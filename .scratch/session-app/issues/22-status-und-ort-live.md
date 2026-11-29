# 22: Status und Ort live

**What to build:** Jede Kachel zeigt live ihren **Status** (*braucht dich*, *frei*, *läuft*, *beendet*) und ihren **Ort** (*App*, *Terminal*, *Hintergrund*, *nirgends*). Die Statusfarben gelten überall, auch auf der Startseite. [Spezifikation](../spec.md) Abschnitt 3.2, 5.1, 5.2, 5.3 und 6.

**Blocked by:** 21 (Sessions im Raster)

**Status:** ready-for-agent

- [ ] `claude agents --json` wird alle 2 Sekunden in der Login-Shell abgefragt
- [ ] Status-Zuordnung: `waiting` → *braucht dich*, `busy` → *läuft* (beide sofort), `idle` → *frei* erst nach mindestens 5 Sekunden am Stück, nicht gelistet → *beendet*
- [ ] Ort-Zuordnung: `kind: interactive` → *Terminal*, `kind: background` → *Hintergrund*, nicht gelistet → *nirgends* (*App* folgt in Ticket 23)
- [ ] Rahmenfarben und Zusätze wie in Abschnitt 6 (Orange leuchtet, Blau pulsiert, Grau blasser); Status steht immer auch als Wort da
- [ ] Ort steht als kleines Wort unten auf der Kachel; kein Kennzeichen „extern“
- [ ] Zählzeile über dem Raster mit vier Zahlen in den Statusfarben
- [ ] Startseiten-Karte zeigt die Zahl der Sessions und die dringendste Statusfarbe (Orange vor Grün vor Blau)
- [ ] Ein Statuswechsel ändert die Reihenfolge im Raster nicht
  > **Überholt durch [Raster nach Status sortieren](38-raster-nach-status-sortieren.md):** Ein Statuswechsel rückt die Kachel jetzt an ihre neue Stelle.
