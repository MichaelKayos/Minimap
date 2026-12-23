---
stage: verify
---

# 49: Geordnete Entscheidungstabellen prüfen und ausführen

**What to build:** Eine kleine, geschlossene Regelsprache in src/shared/studio/decision-table.ts prüft Fremddaten und bindet Parameter einmal. Für ein Ergebnis und seine Erklärung gilt derselbe Durchlauf.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ungültige Fakten, Operatoren, Parameter, Ergebnisnamen, doppelte IDs und fehlender Rückfall ergeben invalid-definition.
  - Prüfung: critical · Eine zweite Zeile mit gleicher ID scheitert vor dem ersten Vergleich · manual
  - Beleg: test · marking-rule.test.ts weist unzulässige Zeilen, Faktentypen, Operatoren, Identitäten und Versionen vor der Ausführung zurück. · 819066e77
- [x] Die erste passende Zeile gewinnt. Ein späterer Treffer ändert weder Ergebnis noch Spur. Ohne Treffer gilt der explizite Rückfall.
  - Prüfung: critical · Eine künstlich vorgezogene passende Zeile gewinnt und unterdrückt spätere Treffer · manual
  - Beleg: test · Eine vorgezogene passende Zeile gewinnt. Die Spur endet am ersten Treffer oder dem erklärten Rückfall. · 819066e77
- [x] Nachträgliches Ändern der Eingabedaten ändert den kompilierten Plan nicht. Zwei Ausführungen liefern dieselbe Spur ohne Uhr, Zufall oder I/O.
  - Prüfung: review · Mutation der Quelltabelle ändert den bereits gebundenen Plan nicht · manual
  - Beleg: test · Nach dem Binden werden Quellzeilen umsortiert und verändert. Ergebnis und Spur des ersten Plans bleiben stabil. · 819066e77

## Comments

22.12.2026 · In #292 begonnen. Prüfung am gemeinsamen Stand.

22.12.2026 · [CI für 819066e77 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50989514474). 24.345 Tests bestanden, 30 übersprungen. Frühere Läufe meldeten TS2379 in RuleVariants.vue, die Komplexität der Vorlage und den deutschen Textanker in model-evidence.ts. Lokal überschritt EnvironmentView.ssr.test.ts die Frist von 5.000 ms. Im Nachlauf bestanden alle 48 Tests der vier betroffenen Dateien. [Nachweise](../research/deklarative-systeme.md#prüfläufe-des-durchstichs).
