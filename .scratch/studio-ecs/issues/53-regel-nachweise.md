---
stage: verify
---

# 53: Quellen und Entscheidungswege gemeinsam prüfen

**What to build:** Die Quellenprüfung der Projektkarte auf die Definition ausrichten. Den Vertrag zwischen echter Zuordnung, Tabellenspur und Workflow-Simulation mit denselben Beispielen prüfen.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 14, 50

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Codespur zeigt auf die deklarative Tabelle. Mehrdeutige oder fehlende Fundstellen bleiben Lücken.
  - Prüfung: critical · Doppelter Tabellenanker erzeugt keine erfundene Zeilennummer · manual
  - Beleg: test · model-evidence.test.ts prüft die Zeilen der Tabellendefinition und mehrdeutige, verweigerte und fehlende Fundstellen. · 819066e77
- [x] Elf Fälle einschließlich 95/64, exakter Grenze und fehlendem zweiten Treffer bestehen über alle drei Wege.
  - Prüfung: critical · Die letzte Simulationsausgabe entspricht dem Ergebnis des fachlichen Adapters · manual
  - Beleg: test · Elf Fälle in reanchor.test.ts vergleichen fachliche Zuordnung, Treffer der Erklärung und letzten Vorschauzustand einschließlich 90,1 gegen 60,1 und 60,2. · 819066e77
- [x] Ticket, Code und Test bleiben getrennt versioniert. Die Prüfung liest nur die drei freigegebenen Pfade.
  - Prüfung: review · Die drei gelesenen Pfade und ihre getrennten Versionen sind im Test sichtbar · manual
  - Beleg: test · Der Leseadapter liefert getrennte Versionen und gibt genau die Pfade von Definition, Vertragsprüfung und Anforderung frei. · 819066e77

## Comments

22.12.2026 · In #292 begonnen. Prüfung am gemeinsamen Stand.

22.12.2026 · [CI für 819066e77 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50989514474). 24.345 Tests bestanden, 30 übersprungen. Frühere Läufe meldeten TS2379 in RuleVariants.vue, die Komplexität der Vorlage und den deutschen Textanker in model-evidence.ts. Lokal überschritt EnvironmentView.ssr.test.ts die Frist von 5.000 ms. Im Nachlauf bestanden alle 48 Tests der vier betroffenen Dateien. [Nachweise](../research/deklarative-systeme.md#prüfläufe-des-durchstichs).
