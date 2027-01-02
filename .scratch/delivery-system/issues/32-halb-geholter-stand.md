---
stage: verify
---

# 32: Ein halb geholter Stand hält keine Session auf

**What to build:** Liegt der neueste Stand des Kanals erst teilweise im Klon, holt der Befehl den Rest, statt zu scheitern.

**Type:** bug

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md)

**Anlass:** Volle CI auf `de0e95974f` (#372 im Hauptprojekt), Windows: „zugleich gesendet, kommt alles an“ scheiterte mit `git read-tree: fatal: unable to read tree`. Auftrag des Delivery Managers vom 29.12.2026.

**Ursache:** Vor dem Holen prüfte der Befehl nur, ob der Commit da ist. Holt ein zweiter Befehl im selben Klon gerade dieselben Objekte, liegt der Commit vor seinen Verzeichnissen und Dateien da, und der erste holt nicht mehr. Bricht der zweite ab, scheitert jeder Befehl in diesem Klon, bis eine neue Nachricht kommt.

## Abnahmekriterien

- [x] Fehlen Verzeichnisse, Dateien oder Vorgänger des neuesten Standes, liest und sendet der Befehl trotzdem.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-lesen.platform.test.ts`, „liest und sendet auch“, drei Fälle, vorher rot
- [x] Die Prüfung bleibt auch bei einem großen Kanal kurz.
  - Prüfung: standard · Messung · manual
  - Beleg: manual · laufender Kanal mit rund 2500 Commits, Linux: zusammen rund 50 Millisekunden je Aufruf
- [ ] Die Plattformtests sind unter Windows grün.
  - Prüfung: critical · volle CI · manual

## Comments

- Der Fehler ist mit einem halben Abruf nachgestellt, nicht mit echter Gleichzeitigkeit: Ein Belastungslauf unter Linux (je 45 Sekunden, acht Befehle zugleich, rund 370 Läufe) zeigte ihn weder mit der alten noch mit der neuen Fassung. Dass er unter Windows genau so entstand, ist nach der Meldung sehr wahrscheinlich, aber nicht bewiesen.
- 2026-12-29: Die volle CI von #372 blieb mit der Behebung unter Windows rot, gleiche Meldung. Es gibt also einen zweiten Auslöser, siehe Ticket 33. Der halbe Abruf hier ist trotzdem echt: Der Delivery Manager hat ihn mit gebremstem Auspacken nachgestellt.
