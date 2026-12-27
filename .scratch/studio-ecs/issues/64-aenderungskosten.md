---
stage: verify
---

# 64: Änderungskosten mit einer zweiten Entscheidung prüfen

**What to build:** Füge eine zweite reine Entscheidung als Testdefinition hinzu. Messe die Zahl der notwendigen Änderungen am Auswerter, an den fachfremden Modulen und an der Darstellung.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 51, 53, 55

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Eine neue Zeile eines vorhandenen Typs verlangt nur geänderte Definitionsdaten und einen Prüffall.
  - Prüfung: critical · Der Änderungsvergleich enthält keine Anpassung des Auswerters · manual
  - Beleg: test · decision-reuse.test.ts ergänzt eine vorrangige Zeile für fehlende Vollständigkeit als Daten. Die Kontrollprobe mit vollständigem Nachweis bleibt unverändert. · 68bf09d3b
- [x] Die zweite Testdefinition lässt sich ohne neue Verzweigung im Auswerter prüfen und wieder entfernen.
  - Prüfung: critical · Entfernen der zweiten Definition lässt die erste vollständig ausführbar · manual
  - Beleg: test · Beide Fassungen der zweiten Definition laufen ohne Änderung des Auswerters. Die ursprüngliche Markierung erhält vor und nach dem Versuch dieselbe Erklärung. · 68bf09d3b
- [x] Ein Architekturtest meldet einen zweiten Entscheidungspfad oder direkte Zugriffe auf Uhr und Seiteneffekte im Auswerter.
  - Prüfung: review · Eine Testmutation mit direkter Uhrabfrage scheitert im Architekturtest · manual
  - Beleg: test · entscheidungen.test.ts erkennt eingebrachte Uhr- und Dateizugriffe, einen abweichenden Rückgabeweg und eine zusätzliche Verzweigung in der Erklärung. · 68bf09d3b

## Comments

22.12.2026 · [CI für 68bf09d3b bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51003981454). Lokaler Vorlauf mit TS2345 und acht fehlgeschlagenen Tests während der Integration. Im Nachlauf bestanden alle 40 Tests der fünf erneut geprüften Dateien. [Prüfprotokoll und Grenzen](../research/revisionen-und-regeln.md#prüfung-der-integration).

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
