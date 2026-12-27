# 18: Weniger Last im Hauptprozess bei vielen Sessions

**What to build:** Das Kostenbuch wird alle 15 s im Hauptprozess am Stück gelesen, umgewandelt und geschrieben, und jedes Nachlesen vergleicht die ganzen Kostendaten als Text. Bei vielen Sessions soll das den Hauptprozess nicht merkbar aufhalten; die erste Live-Aktualisierung nach dem Öffnen soll nicht doppelt so lange warten wie das erste Lesen.

**Type:** task

**Blocked by:** 05, 06

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Gemessen mit einem großen Ordner (Zahl der Transkripte und Größe des Kostenbuchs in den Comments): wie lange der Hauptprozess je Schreiben und je Nachlesen blockiert, vorher und nachher.
- [ ] Das Schreiben des Kostenbuchs blockiert den Hauptprozess nicht mehr am Stück (etwa nur Geändertes, in Teilen oder außerhalb des Hauptprozesses).
- [ ] Die erste Live-Aktualisierung nach dem Öffnen wartet nicht auf das Doppelte der ersten Lesezeit (`cost-view.ts`, `src/shared/util/follow.ts`).
- [ ] Die Summen bleiben gleich; die bestehenden Tests sind grün.

## Comments

- 2026-12-19: Aus dem Integrations-Review des Kosten-Laufs (P2 5 und 6).
- 2026-12-19, Triage: bereit für einen Agenten. Zuerst messen (erstes Kriterium); bringt die Messung keinen merkbaren Halt des Hauptprozesses, reicht der Beleg in den Comments und das Ticket geht mit dieser Begründung in die Prüfspalte.
