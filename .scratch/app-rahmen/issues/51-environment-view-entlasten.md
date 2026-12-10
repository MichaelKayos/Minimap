# 51: `EnvironmentView.vue` entlasten

**What to build:** EnvironmentView.vue entlasten.

**Type:** task

**Blocked by:** [app-rahmen/49](49-befehle-und-tasten-aus-dem-register.md), [technik/178](../../technik/issues/178-navigation-an-einer-stelle.md), [technik/179](../../technik/issues/179-besitz-in-der-oberflaeche-ueber-vue-scope.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.5, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.5; Review 6. **Was:** „Gehe zu“-Befehle, Schublade und Fokus im Raster in Composables. Die Aufrufe von `follow()` (heute 11) laufen über die Liste aus 4.8. Die zehn weitergereichten Ereignisse der Seitenleiste gehen über Store oder Befehle (4.1).

## Abnahmekriterien

- [ ] Unter 500 Zeilen (heute 990); höchstens acht Stores (heute 17).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
