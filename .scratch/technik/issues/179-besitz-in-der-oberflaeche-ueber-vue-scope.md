# 179: Besitz in der Oberfläche über Vues Scope

**What to build:** Besitz in der Oberfläche über Vues Scope.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.8, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.8; Review 6, 8.2; Effect-Bewertung, Vorschlag C. **Was:** `useDomEvent(target, type, fn)` und `useInterval` melden sich über `onScopeDispose` ab, wie heute `use-window-key.ts` und `use-overlay.ts`. Die Lint-Regel für Tasten am Fenster gilt für jeden Zuhörer an `window` und `document` (heute 18 Stellen). Stores, die dem Hauptprozess folgen, melden sich in einer Liste an und laufen in einem `effectScope`, den `App` bzw. `EnvironmentView` beim Abbau stoppen. Keine eigene Besitzklasse in der Oberfläche. `stores/sidebar.ts` gibt seinen Zuhörer frei, `stores/drawer.ts` hält kein Element.

## Abnahmekriterien

- [ ] Kein `addEventListener` an `window` oder `document` und kein `setInterval` in Stores und Composables außerhalb der Helfer (Lint).
- [ ] Jede Anmeldung an ein Ereignis des Hauptprozesses liegt in einem Vue-Scope; ein Test stoppt den Scope und prüft, dass kein Zuhörer übrig ist.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
