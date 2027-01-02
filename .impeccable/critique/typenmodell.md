---
target_identity: Whiteboards/Typenmodell.html
title: Minimap · Typenmodell
total_score: 19
max_score: 40
p0_count: 0
p1_count: 2
p2_count: 3
p3_count: 1
---

# Impeccable-Review des bisherigen Typenmodells

Zwei unabhängige Bewertungen der ersten Version vor dem Umbau. A bewertete die Bedienung anhand der zehn Nielsen-Heuristiken, B prüfte Quelltext und Chromium bei 1440 und 390 Pixeln. Der automatische Impeccable-Detektor war nicht installiert. Die Punkte beziehen sich ausschließlich auf die Ausgangsversion.

**19 von 40 Punkten.** In Reihenfolge der Heuristiken 1 bis 10 ergaben sich 2, 3, 2, 3, 1, 2, 1, 3, 1 und 1 Punkte.

Der Graph unterstützt das Lesen einzelner Typen. Beim Wechsel zwischen Fundstellen und beim Export verliert man den Überblick über die Datenmenge. Gerade bei gleichnamigen Typen müssen Pfad, Richtung und Treffer erhalten bleiben.

## All Findings

| ID | P | H | Where | What | Fix |
|---|---|---|---|---|---|
| T1 | P1 | 1,7 | Suche | Von 2.871 Treffern für src/shared/ sind nur 80 erreichbar. | Durchgängige Trefferliste, Zähler, Filter und Gruppierung anbieten. |
| T2 | P1 | 5 | Export | Bei AbsolutePath erhält man höchstens sechs der 591 eingehenden Bezüge. | Umfang vor dem Export nennen und Gesamtexport anbieten. |
| T3 | P2 | 3,6 | Navigation | Typwechsel verwirft Suche und Richtung. | Suchkontext und Bezugsrichtung erhalten. |
| T4 | P2 | 1,7 | Tastatur | Fokus geht verloren, Trefferzahl bleibt stumm. | Statusregion, Pfeiltasten und Fokus auf der Typüberschrift vorsehen. |
| T5 | P2 | 6,8 | Mobil | Grafik beginnt bei 420 px, Pfeile fehlen. | Suche auslagern, Richtung an den Zeilen zeigen und Felder vorziehen. |
| T6 | P3 | 4 | Darstellung | Helle Flächen und Türkis weichen von Minimap ab. | Projektfarben und Typografie übernehmen. |
