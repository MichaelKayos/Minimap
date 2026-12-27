---
stage: verify
---

# 58: Betroffene Regeln und Nachweise bestimmen

**What to build:** Baue einen rückwärts lesbaren Index der typisierten Verweise aus Regel, fachlicher Verwendung, Anforderung und Test. Verwende den bestehenden Produktgraphen.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 03, 53, 54

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Eine Abstandsänderung findet die Zielzuordnung und ihre abhängigen Tests genau einmal. Unabhängige Workflows bleiben unberührt.
  - Prüfung: critical · Eine geteilte Verwendung führt genau einmal zum abhängigen Test · manual
  - Beleg: test · ModelImpact.test.ts prüft die Abstandskopie mit zwei separaten Vergleichsgruppen und einem gemeinsamen Prüffall. Die davon unabhängige Gruppe bleibt außen vor. · 68bf09d3b
- [x] Ein fehlender oder mehrdeutiger Verweis wird als Lücke geführt. Ein Zyklus terminiert.
  - Prüfung: critical · Ein Rückverweis beendet die Suche ohne Endlosschleife · manual
  - Beleg: test · impact-index.test.ts verfolgt einen Kreis und weist doppelte oder fehlende Zielkennungen als Lücken aus. · 68bf09d3b
- [x] Projekt- und Rechtefilter greifen vor Suche und Zählung. Der inkrementelle Index stimmt mit einem Neuaufbau überein.
  - Prüfung: review · Neuaufbau und Teilaktualisierung enthalten dieselben freigegebenen IDs · manual
  - Beleg: test · Der Prüffall vergleicht Neuaufbau und Ersatz eines Beitrags nach Rechteentzug. Eine fremde Umgebung erhält keine Treffer. · 68bf09d3b

## Comments

22.12.2026 · [CI für 68bf09d3b bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51003981454). Lokaler Vorlauf mit TS2345 und acht fehlgeschlagenen Tests während der Integration. Im Nachlauf bestanden alle 40 Tests der fünf erneut geprüften Dateien. [Prüfprotokoll und Grenzen](../research/revisionen-und-regeln.md#prüfung-der-integration).

![Betroffene Verwendungen nach Quellenprüfung](assets/58-wirkungsgraph-1.png)

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
