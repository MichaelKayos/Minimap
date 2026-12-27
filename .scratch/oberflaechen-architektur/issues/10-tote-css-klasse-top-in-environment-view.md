---
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 10: Tote CSS-Klasse `.top` in EnvironmentView

**Früher:** `user-interface/11`, davor `codebase-quality/78`

**What to build:** Den Hinweis von fallow `css-dead-surface` für `.top` in `src/renderer/src/components/frame/EnvironmentView.vue` auflösen.

**Type:** task

**Status:** needs-triage

## Ausgangslage

`npm run quality:change` meldet seit der Felder-Arbeit (app-rahmen/38) die scoped Klasse `.top` in `EnvironmentView.vue` als unbenutzt und als „introduced design-system drift“. Die Regel steht auf `warn` und blockiert nicht. Der Agent des letzten Merges vermutet einen Fehlalarm: Die Klasse soll die Wurzel von `OverviewTop.vue` gestalten, was über eine scoped Regel im Elternteil nicht greift. Die anderen beiden Klassen aus der Basis (`at-left`, `at-right`) sind mit 38 entfallen.

## Kriterien

- [ ] Geklärt, ob `.top` noch wirkt; wenn nicht, entfernt, sonst in `OverviewTop.vue` oder per `:deep()` an die richtige Stelle.
- [ ] Keine sichtbare Änderung an der Übersicht.
- [ ] `npm run quality:change` ohne diesen Hinweis; `npm run check` grün.
