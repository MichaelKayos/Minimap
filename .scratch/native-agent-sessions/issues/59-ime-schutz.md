---
stage: verify
---

# 59: Eingabemethoden im Composer zusätzlich über keyCode 229 schützen

**What to build:** Ergänze die Prüfung „Komposition läuft“ im Composer um `keyCode === 229`, damit Enter während einer IME-Eingabe nie sendet.

**Type:** task

**Blocked by:** —

**Status:** needs-triage

[Recherche AI Elements Vue und vue-llm, Empfehlung 5](../research/2026-12-20-ai-elements-vue-und-vue-llm.md) · Stelle heute: `src/renderer/src/sessions/native-composer.ts` (Zeile 35–44); Muster: vue-llm `use-prompt-input.ts`

## Abnahmekriterien

- [x] Enter mit `isComposing` oder mit `keyCode === 229` sendet nicht und fügt keinen Zeilenumbruch ein, der die Komposition stört.
- [x] `native-composer.node.test.ts` belegt beide Fälle und dass Enter ohne Komposition weiter sendet.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: `native-composer.ts:36-38` (`composing()`: `isComposing || keyCode === 229`), `composerKey` gibt `'none'` zurück und `NativeComposer.vue:145` ruft kein `preventDefault`; `native-composer.node.test.ts:52-57` (beide Fälle senden nicht, Enter ohne Komposition sendet). Im Review dieselbe Erkennung auch für das Absichtsfeld übernommen (e8b62d602, 4f2c480da), Test `composer-intent.node.test.ts:26-31`. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
