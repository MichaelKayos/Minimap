---
stage: verify
---

# 79: Workflows per Befehl prüfen und veröffentlichen

**What to build:** Ein Befehl prüft Entwürfe unter `.minimap/workflows/` und veröffentlicht sie, mit denselben Regeln wie die App.

**Type:** task

**Blocked by:** None

**Status:** ready-for-human

## Abnahmekriterien

- [x] Der Befehl prüft einen oder alle Entwürfe und nennt je Befund Datei, Schritt und Regel.
  - Beleg: test · tests/unit/scripts/workflows-command.test.ts (Datei, Schritt und Regel) · 5a6771970
  - Beleg: befehl · `npm run workflows -- pruefen`: 10 geprüft, 0 Fehler · 5a6771970
- [x] Mit einer Option veröffentlicht er eine neue Fassung; die App öffnet sie ohne Befund.
  - Beleg: test · tests/unit/scripts/workflows-command.test.ts (die App öffnet die Fassung ohne Befund) · 5a6771970
- [x] Eine vorhandene Fassung überschreibt er nie.
  - Beleg: test · tests/unit/scripts/workflows-command.test.ts (überschreibt nie) · 5a6771970
- [x] Prüfung und Veröffentlichung nutzen den Code der App, keine Kopie.
  - Beleg: commit · `scripts/dev/workflows-command.ts` nutzt Bibliothek, Startplan und Modellprüfung aus `src/` · 5a6771970

## Comments

- 23.12.2026: aus der [Retro zu PR 330](../../../docs/retros/pr-feature-wertstrom-73e0668.md), Verbesserung 4.
- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 5a6771970.
