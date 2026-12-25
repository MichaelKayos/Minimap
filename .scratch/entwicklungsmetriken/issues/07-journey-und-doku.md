# 07: E2E-Journey und Doku der Metriken

**What to build:** Eine Journey belegt den Weg vom Einschalten bis zum Verlauf; die Doku nennt die Funktion.

**Plan:** [Spezifikation](../spec.md), Entscheidungen 1 bis 6

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

Rezept: `docs/howto/e2e-journey.md`, Strategie `docs/e2e-teststrategie.md`.

## Abnahmekriterien

- [ ] Eine Journey schaltet die Erweiterung ein, bestätigt die Zuordnung, ruft ab und öffnet einen Verlauf, mit einem gestellten `gh` ohne Netz.
  - Prüfung: standard · Journey grün in der Linux-E2E · manual
- [ ] Eine zweite zeigt ein Projekt ohne GitHub mit Teilumfang und Gründen.
  - Prüfung: standard · Journey grün in der Linux-E2E · manual
- [ ] `PRODUCT.md`, `GLOSSARY.md`, `docs/user-flows.md` und `docs/metriken.md` beschreiben die Funktion; „Metriken“ ist von „Kennzahlen“ einer Session abgegrenzt.
  - Prüfung: review · Begriffe gegen `GLOSSARY.md` gelesen · manual

## Comments
