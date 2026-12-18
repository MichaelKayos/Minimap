---
stage: verify
---

# 04: Der Wächter

**What to build:** Ein Wächter je Ordner im Hauptprozess beobachtet `.scratch/`, Worktrees und Sessions und startet abholbare Tickets nach den Regeln von 02 mit dem Start aus 03, bis die Gleichzeitigkeit erreicht ist.

**Type:** task

**Blocked by:** 02, 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q4, Q8, Q10, Q13, Q14, Q20, Q27, Q28, Q36.

## Abnahmekriterien

- [x] Ein Wächter je Ordner, auch wenn der Ordner in mehreren Fenstern offen ist; er lebt, solange eines davon offen ist (Q10, Q27).
- [x] Konfiguration lokal je Rechner und Ordner im Benutzerdatenordner, nicht in `workflow.json`; gelesen mit einem Valibot-Schema, ungültige Teile fallen auf Vorgaben zurück (Q4).
- [x] Der Schalter bleibt gespeichert; beim nächsten Öffnen des Ordners macht der Wächter weiter (Q10).
- [x] Nur Sessions mit Status *läuft* belegen einen Platz; ab Werk 1, höchstens 4 (Q8).
- [x] Kein Modellaufruf, solange nichts abholbar ist; keine Zeit- und Tagesgrenze (Q28).
- [x] Nach 3 gescheiterten Starts hintereinander hält er an, Zustand „angehalten“ mit Grund (Q14).
- [x] Ausschalten holt nichts Neues; laufende Sessions laufen weiter (Q20).
- [x] Hängengebliebene Tickets startet er nie selbst; „Erneut starten“ startet genau dieses Ticket, sofort, auch wenn der Autopilot aus oder angehalten ist oder alle Plätze belegt sind; es zählt nicht zu den 3 Fehlstarts und hebt „angehalten“ nicht auf (Q13, Q36).
- [x] Unit-Tests für Gleichzeitigkeit, Anhalten und Wiederaufnahme nach Neustart; e2e mit dem Ersatzteil von `claude`.

## Comments

**2026-12-11:** gebaut in Welle 2 auf `feature/always-on-agents` (Commits `2d58fc3f`, `af712042`, `562a7789`, `a0266fac`), Prüfung am Ende.

**2026-12-11, Prüfung am Ende (implement-feature):** auf `feature/always-on-agents` `npm run check` grün (668 Dateien, 8079 Tests, Coverage, Build, Budget, quality); `npm run quality:change -- --base 3a6a769d` ohne neue Befunde; Fake-E2E 182 bestanden, die zwei roten Fälle (14 Anordnung, 15 Tastatur) zählten den neuen Knopf „Autopilot“ nicht mit, angepasst und einzeln grün. Reviews (Spec, Integration, Standards) ohne P0, alle P1 behoben; Verbesserungs- und Polierdurchgang gemacht. Von Hand prüfen: Autopilot in der echten App einschalten, ein Ticket aus Ready bis in die Prüfspalte laufen lassen, Vertrauensabfrage von Claude im neuen Worktree-Ordner beobachten.
