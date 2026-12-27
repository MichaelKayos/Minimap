---
stage: verify
---

# 54: Produktdefinitionen als typisierte Revisionen lesen

**What to build:** Erweitere den Leser in shared/studio/product-model.ts um einzeln adressierbare, typisierte Definitionen. Migriere bisherige Textfelder beim expliziten Speichern mit Versionsvergleich.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 04, 52

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Für eine bestehende Fassung liefern alter und neuer Leser identische Objekte, Verweise und Reihenfolge. Öffnen ändert keine Datei.
  - Prüfung: critical · Altbestand laden und vor und nach dem Lesen bytegleich vergleichen · manual
  - Beleg: test · product-model.test.ts vergleicht den Altbestand vor und nach dem Laden bytegenau. product-definitions.test.ts prüft Reihenfolge und Objektverweise sowie zwei gleichlautende Gruppen. · 68bf09d3b
- [x] Unbekannte Definitionen bleiben unverändert erhalten und nicht ausführbar. Fehler einer Definition sperren nur deren abhängige Schritte.
  - Prüfung: critical · Eine unbekannte Komponente übersteht den Speichervorgang einer anderen · manual
  - Beleg: test · product-definitions.test.ts erhält einen unbekannten Typ und die betroffenen Verweise. Kollisionen von Feldkennungen lassen unabhängige Definitionen lesbar. · 68bf09d3b
- [x] Eine konkurrierende Speicherung erzeugt einen Konflikt. Die bisherige Revision bleibt wiederherstellbar.
  - Prüfung: review · Zwei Änderungen derselben Basis ergeben einen Erfolg und einen Konflikt · manual
  - Beleg: test · Zwei Schreibversuche auf gleicher Basis ergeben genau einen Erfolg. Die Rücknahme als neue Revision bewahrt die beiden vorherigen graphischen Fassungen. · 68bf09d3b

## Comments

22.12.2026 · [CI für 68bf09d3b bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51003981454). Lokaler Vorlauf mit TS2345 und acht fehlgeschlagenen Tests während der Integration. Im Nachlauf bestanden alle 40 Tests der fünf erneut geprüften Dateien. [Prüfprotokoll und Grenzen](../research/revisionen-und-regeln.md#prüfung-der-integration).

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
