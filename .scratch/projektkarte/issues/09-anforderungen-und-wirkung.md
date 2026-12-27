---
stage: verify
---

# 09: Anforderungen, Gates und Wirkung auf der Projektkarte

**What to build:** Die Projektkarte zeigt zu einem Feature seine Anforderungen mit Ticket und Beleg, den Stand der Gates und das Urteil zur Wirkung, gelesen aus dem Plan.

**Type:** task

**Status:** ready-for-human

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 8 · Format: `docs/wertstrom/artefakte.md`, Leser: `scripts/lib/wertstrom.mjs`

Als Product Manager möchte ich von einer Idee bis zu ihrer Wirkung klicken können, damit ich sehe, was belegt ist und was fehlt.

## Abnahmekriterien

- [x] Ein Feature mit Plan zeigt je Anforderung Rang, Tickets und belegte Kriterien, jeweils mit Sprung zur Datei.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/components/project-map/MapPlans.test.ts, tests/unit/main/workflow/feature-plans.test.ts · 0091c39c2
- [x] Lücken stehen als Wort da, nicht nur als Farbe.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/components/project-map/MapPlans.test.ts (Lücken als Wort) · 0091c39c2
- [x] Pläne ohne Kennungen sehen aus wie heute.
  - Prüfung: standard · Komponententest · manual
  - Beleg: test · tests/unit/renderer/src/components/project-map/MapPlans.test.ts, tests/unit/main/workflow/feature-plans.test.ts (Pläne ohne Kennungen) · 0091c39c2
- [x] Die Karte liest nur; sie schreibt nichts in den Plan.
  - Prüfung: review · Codeprüfung · manual
  - Beleg: test · tests/unit/main/workflow/feature-plans.test.ts (Dateien unverändert) · 0091c39c2

## Comments

- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 0091c39c2. In der App bei rund 300 px angesehen.
