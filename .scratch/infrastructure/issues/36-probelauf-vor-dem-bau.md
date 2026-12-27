---
stage: verify
---

# 36: Probelauf vor dem Bau

**What to build:** Bevor viel auf Fähigkeiten der App aufbaut, die noch niemand so genutzt hat, zeigt ein kleiner Lauf in der echten App, dass sie tragen.

**Type:** task

**Blocked by:** None

**Status:** ready-for-human

## Abnahmekriterien

- [x] `technical-discovery` verlangt eine Liste der neu genutzten Fähigkeiten, je mit einem Probelauf in der echten App oder dem Grund, warum keiner nötig ist.
  - Beleg: commit · `.claude/skills/technical-discovery/SKILL.md`, Schritt 3 „Newly used capabilities“ · 5a6771970
- [x] `implement-feature` beginnt die erste Welle nicht, solange eine dieser Fähigkeiten ohne Ergebnis ist.
  - Beleg: commit · `.claude/skills/implement-feature/SKILL.md`, Schritte 1 und 3 · 5a6771970
- [x] Scheitert ein Probelauf, wird die Lücke zum Ticket, das die abhängigen Tickets blockiert.
  - Beleg: commit · `.claude/skills/implement-feature/SKILL.md`, Schritt 1 (gescheiterter Probelauf wird blockierendes Ticket) · 5a6771970

## Comments

- 23.12.2026: aus der [Retro zu PR 330](../../../docs/retros/pr-feature-wertstrom-73e0668.md), Verbesserung 1.
- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 5a6771970.
