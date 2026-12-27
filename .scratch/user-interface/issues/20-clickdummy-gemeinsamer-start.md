# 20: Clickdummy-Werkbank: gleicher Start wie die App

**Früher:** `technik/255`

**What to build:** Das Kit führt nicht aus, was `src/renderer/src/main.ts` beim Start tut (`keepDotPulsesInStep`, `loadTerminalFont`, `followLanguage`, Fehlerbericht). App und Werkbank teilen sich einen Start, ohne dass `src/` die Werkbank kennt.

Plan: [Clickdummy-Werkbank](../specs/clickdummy-werkbank.md). Aus dem Pilot user-interface/17.

**Type:** task

**Blocked by:** 17

**Status:** needs-triage

## Abnahmekriterien

- [ ] Ein gemeinsamer Start in `src/renderer/src/` wird von `main.ts` und vom Kit genutzt; die Grenze aus user-interface/14 bleibt.
- [ ] Ein Clickdummy mit dem ganzen Fenster zeigt Punkte, Terminal-Schrift und Sprachwechsel wie die App.

## Comments
