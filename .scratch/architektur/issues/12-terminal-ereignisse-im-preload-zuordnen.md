# 12: Ereignisse je Terminal im Preload-Skript zuordnen (Arbeitspaket 1.4)

**What to build:** `onTerminalExit` und `onReadTerminalScreen` melden heute jedem Terminal jedes Ereignis, jedes filtert selbst nach seiner Session. Das Preload-Skript ordnet sie künftig der Session zu, wie heute schon die Ausgabe. `setMaxListeners(0)` entfällt. Befund B3 im [Review](../../../docs/review/review.md). Bezug: [Plan](../../../docs/review/spec.md), Phase 1, Arbeitspaket 1.4.

**Blocked by:** [09](09-vertrag-und-router.md)

**Status:** ready-for-agent

- [ ] Das Preload-Skript ordnet Ende und Bildschirm-Anfrage der Session zu; `setMaxListeners(0)` ist entfallen
- [ ] 30 offene Terminals erzeugen je Ereignis einen Aufruf, nicht 30

## Comments
