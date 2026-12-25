---
stage: verify
---

# 37: Echte Befunde von geschätzten trennen

**What to build:** `npm run quality:change` zeigt getrennt, welche neuen Befunde sicher sind und welche nur auf geschätzter Coverage beruhen.

**Type:** task

**Blocked by:** None

**Status:** ready-for-human

## Abnahmekriterien

- [x] Neue Befunde stehen zuerst, geerbte nur als Zahl.
  - Beleg: test · tests/unit/scripts/audit-report.test.ts (sichere zuerst, geerbte nur als Zahl) · 5a6771970
- [x] Befunde, die allein aus geschätzter Coverage kommen, stehen in einer eigenen Gruppe und lassen den Lauf nicht scheitern.
  - Beleg: test · tests/unit/scripts/audit-report.test.ts (nur geschätzte Befunde lassen den Lauf nicht scheitern) · 5a6771970
- [x] Ein sicherer neuer Befund beendet den Lauf weiter mit 1, auch in Testdateien.
  - Beleg: test · tests/unit/scripts/audit-report.test.ts (sicherer Befund in einer Testdatei scheitert) · 5a6771970
- [x] Ein Test belegt die Aufteilung an einem Bericht mit beiden Arten.
  - Beleg: test · tests/unit/scripts/audit-report.test.ts (Bericht mit sicheren und geschätzten Befunden) · 5a6771970

## Comments

- 23.12.2026: aus der [Retro zu PR 330](../../../docs/retros/pr-feature-wertstrom-73e0668.md), Verbesserung 2.
- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 5a6771970.
