---
stage: verify
---

# 58: Folgen ans Ende überall gleich

**What to build:** Lass die laufende Werkzeugausgabe dieselbe Logik für das Folgen ans Ende nutzen wie der Verlauf.

**Type:** task

**Blocked by:** —

**Status:** needs-triage

[Recherche AI Elements Vue und vue-llm, Empfehlung 4](../research/2026-12-20-ai-elements-vue-und-vue-llm.md) · Stellen heute: `src/renderer/src/components/sessions/NativeToolOutput.vue` (Zeile 8–17) neben `src/renderer/src/composables/use-follow-end.ts`

## Abnahmekriterien

- [x] `NativeToolOutput.vue` hat keine eigene Folge-Logik mehr, sondern nutzt `use-follow-end.ts`.
- [x] Wer in der Werkzeugausgabe hochscrollt, wird nicht zurückgezogen; wer am Ende ist, folgt neuen Zeilen. Auswahl von Text hält das Folgen an, wie im Verlauf.
- [x] Komponententest für Folgen, Anhalten beim Hochscrollen und Wiederaufnahme am Ende.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: `NativeToolOutput.vue:11-15` nutzt `useFollowEnd` ohne eigene Folge-Logik; `NativeToolOutput.test.ts:29,35,47` (folgt am Ende, hochscrollen hält an, Wiederaufnahme am Ende, Textauswahl hält das Folgen an). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
