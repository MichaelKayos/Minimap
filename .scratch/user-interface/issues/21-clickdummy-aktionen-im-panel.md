# 21: Clickdummy-Werkbank: eigene Aktionen im Panel

**Früher:** `technik/256`

**What to build:** Ein Clickdummy meldet Aktionen an, die das Panel als Knöpfe zeigt, etwa Menübefehle oder Ereignisse über `sample.emit`, statt sie als Zustände nachzubilden.

Plan: [Clickdummy-Werkbank](../specs/clickdummy-werkbank.md). Aus dem Pilot user-interface/17.

**Type:** task

**Blocked by:** 17

**Status:** needs-triage

## Abnahmekriterien

- [ ] `mountClickdummy` nimmt Aktionen mit Beschriftung entgegen; das Panel zeigt sie als Knöpfe.
- [ ] Der Pilot löst „Hilfe → Tastenkürzel“ als Aktion aus statt als Zustand.
- [ ] Unit-Tests für die Aktionen.

## Comments
