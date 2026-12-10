# 04: Der Wächter

**What to build:** Ein Wächter je Ordner im Hauptprozess beobachtet `.scratch/`, Worktrees und Sessions und startet abholbare Tickets nach den Regeln von 02 mit dem Start aus 03, bis die Gleichzeitigkeit erreicht ist.

**Type:** task

**Blocked by:** 02, 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q4, Q8, Q10, Q13, Q14, Q20, Q27, Q28, Q36.

## Abnahmekriterien

- [ ] Ein Wächter je Ordner, auch wenn der Ordner in mehreren Fenstern offen ist; er lebt, solange eines davon offen ist (Q10, Q27).
- [ ] Konfiguration lokal je Rechner und Ordner im Benutzerdatenordner, nicht in `workflow.json`; gelesen mit einem Valibot-Schema, ungültige Teile fallen auf Vorgaben zurück (Q4).
- [ ] Der Schalter bleibt gespeichert; beim nächsten Öffnen des Ordners macht der Wächter weiter (Q10).
- [ ] Nur Sessions mit Status *läuft* belegen einen Platz; ab Werk 1, höchstens 4 (Q8).
- [ ] Kein Modellaufruf, solange nichts abholbar ist; keine Zeit- und Tagesgrenze (Q28).
- [ ] Nach 3 gescheiterten Starts hintereinander hält er an, Zustand „angehalten“ mit Grund (Q14).
- [ ] Ausschalten holt nichts Neues; laufende Sessions laufen weiter (Q20).
- [ ] Hängengebliebene Tickets startet er nie selbst; „Erneut starten“ startet genau dieses Ticket, sofort, auch wenn der Autopilot aus oder angehalten ist oder alle Plätze belegt sind; es zählt nicht zu den 3 Fehlstarts und hebt „angehalten“ nicht auf (Q13, Q36).
- [ ] Unit-Tests für Gleichzeitigkeit, Anhalten und Wiederaufnahme nach Neustart; e2e mit dem Ersatzteil von `claude`.

## Comments
