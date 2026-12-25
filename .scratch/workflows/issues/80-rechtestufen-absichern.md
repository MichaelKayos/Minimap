---
stage: verify
---

# 80: Rechtestufen an einer Stelle lesen

**What to build:** Alle Stellen lesen die Rechtestufe eines Schritts über dieselbe Funktion, und ein Test meldet unbekannte Werte.

**Type:** task

**Blocked by:** None

**Status:** ready-for-human

## Abnahmekriterien

- [x] Editor, Startdialog, Skill und Lauf lesen die Stufe über eine gemeinsame Funktion, die auch alte Werte kennt.
  - Beleg: test · tests/unit/shared/workflows/capability-levels.test.ts; Editor, Startplan, Lauf und Skill lesen über `storedCapabilityProfileSchema` · 5a6771970
- [x] Ein Test scheitert, wenn ein Workflow oder ein Text der Oberfläche eine Stufe nennt, die es nicht gibt.
  - Beleg: test · tests/unit/shared/workflows/capability-levels.test.ts (Workflows und Texte in beiden Sprachen) · 5a6771970

## Comments

- 23.12.2026: aus der [Retro zu PR 330](../../../docs/retros/pr-feature-wertstrom-73e0668.md), Verbesserung 5.
- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 5a6771970.
