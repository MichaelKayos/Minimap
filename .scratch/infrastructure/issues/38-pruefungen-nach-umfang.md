---
stage: verify
---

# 38: Lokale Prüfungen nach Umfang

**What to build:** `npm run check:fast` und `npm run quality:change` lassen aus, was die Änderung nicht betreffen kann.

**Type:** task

**Blocked by:** None

**Status:** ready-for-human

## Abnahmekriterien

- [x] Ändert der Zweig nur Dateien, die weder Code noch Konfiguration sind, entfallen Typecheck und fallow, und die Ausgabe nennt das.
  - Beleg: test · tests/unit/scripts/change-scope.test.ts (kein Code, fallow entfällt) · 5a6771970
- [x] Bei einer Änderung an Code oder Konfiguration laufen dieselben Prüfungen wie heute.
  - Beleg: test · tests/unit/scripts/change-scope.test.ts (prüft im Zweifel) · 5a6771970
- [x] Tests, die Skills, Doku oder Workflows lesen, laufen weiter, wenn eine dieser Dateien geändert ist.
  - Beleg: test · tests/unit/scripts/doc-readers.test.ts · 5a6771970
- [x] Die CI prüft unverändert alles.
  - Beleg: befehl · `git diff origin/main...HEAD --stat -- .github`: keine Änderung · 5a6771970

## Comments

- 23.12.2026: aus der [Retro zu PR 330](../../../docs/retros/pr-feature-wertstrom-73e0668.md), Verbesserung 3.
- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 5a6771970.
