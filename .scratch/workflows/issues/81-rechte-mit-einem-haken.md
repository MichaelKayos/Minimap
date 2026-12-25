---
stage: verify
---

# 81: Rechte eines Laufs mit einem Haken freigeben

**What to build:** Der Startdialog bietet einen Haken für alle Rechte eines Laufs. Beim Wertstrom sind es heute 36 einzelne Haken.

**Type:** task

**Blocked by:** None

**Status:** ready-for-human

## Abnahmekriterien

- [x] Ein Haken wählt alle angezeigten Rechte, auch die der aufgerufenen Workflows, und nimmt sie wieder zurück.
  - Beleg: test · tests/unit/renderer/src/components/workflows/monitor/CalledPermissions.test.ts (ein Haken, auch zurück) · 5a6771970
  - Beleg: manuell · Lauf in der App am 23.12.2026 durch den Agenten, vom Nutzer beauftragt, nicht durch einen Menschen: 0 von 29 auf 29 von 29
- [x] Einzelne Rechte lassen sich weiter ansehen und abwählen.
  - Beleg: test · tests/unit/renderer/src/components/workflows/monitor/CalledPermissions.test.ts (startet erst nach allen Freigaben) · 5a6771970
- [x] Nichts ist beim Öffnen vorausgewählt.
  - Beleg: manuell · Lauf in der App am 23.12.2026 durch den Agenten, vom Nutzer beauftragt, nicht durch einen Menschen: beim Öffnen 0 von 29 gewählt

## Comments

- 23.12.2026: aus der [Retro zu PR 330](../../../docs/retros/pr-feature-wertstrom-73e0668.md), Verbesserung 6.
- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 5a6771970.
