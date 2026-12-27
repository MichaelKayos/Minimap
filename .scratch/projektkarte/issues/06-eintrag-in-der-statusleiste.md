# 06: Eintrag in der Statusleiste

**What to build:** Ein leiser Eintrag „Projektkarte“ in der Statusleiste, der die Seite öffnet; mit einer Zahl „n brauchen dich“ nur, wenn eine Session auf der Karte dich braucht.

**Type:** task

**Plan:** Entscheidung 3 der [Spec](../spec.md); Behälter `statusItems` (`src/renderer/src/frame/plugin-slots.ts`, `EnvironmentStatusBar.vue`).

**Blocked by:** 04

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ein Klick öffnet die Projektkarte; der Eintrag steht über den Behälter `statusItems` der Erweiterungen, nicht im Kern verdrahtet.
  - Prüfung: standard · Klick öffnet die Seite · manual
- [ ] Keine Bewegung, kein Ton, keine Farbe ohne Wort; der zugängliche Name nennt die Zahl in Worten.
  - Prüfung: standard · Komponententest: zugänglicher Name „Projektkarte, 2 brauchen dich“ · manual

## Comments

- 2026-12-20: Aus dem Grilling (Entscheidung 3).
- 2026-12-20: Übergabe an den Autopilot.
