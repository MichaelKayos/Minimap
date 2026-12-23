---
stage: verify
---

# 57: Eine Quelle für den Zustand einer Antwort

**What to build:** Führe Text und Zustand (`streaming | done`) einer Antwort direkt in `NativeRow` und baue `@tanstack/ai-vue` aus der Oberfläche aus, sodass die eigene Zeitleiste die einzige Wahrheit ist. Bereinige Doku und ESLint-Regel zum nicht vorhandenen Adapter `src/main/adapters/tanstack-ai/`.

**Type:** task

**Blocked by:** 55, 56

**Status:** needs-triage

[Recherche AI Elements Vue und vue-llm, Empfehlung 3](../research/2026-12-20-ai-elements-vue-und-vue-llm.md) · Stellen heute: `src/renderer/src/composables/use-native-stream.ts` (Zeile 45–56), `docs/architecture.md` (Zeile 168), `eslint.config.js` (Zeile 93–103)

## Umfang

Ticket 06 dieses Bereichs hat TanStack AI bewusst gewählt. Darum zuerst ein ADR unter `docs/adr/` (nächste freie Nummer), das die Ablösung begründet. Muster: Teile je Antwort wie `UIMessage.parts` im AI SDK und `types.ts` in vue-llm, aber als eigenes Valibot-Modell in `src/shared/sessions/`.

## Abnahmekriterien

- [x] ADR beschreibt Anlass, Entscheidung und Folgen und verweist auf Ticket 06.
- [x] `NativeRow` trägt den Antworttext mit `streaming | done`; `texts` und `useChat` entfallen; `@tanstack/ai-vue` ist aus `package.json` entfernt, sofern nichts anderes es nutzt.
- [x] `docs/architecture.md` und `eslint.config.js` nennen keinen Adapter `tanstack-ai` mehr.
- [x] Bestehende Tests des nativen Chats (Streaming, Fehler, Abbruch, Neustart aus dem Journal) bleiben grün; ein neuer Test belegt, dass es keinen zweiten Zustand neben der Zeitleiste gibt.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `docs/adr/0044-antworten-in-der-eigenen-zeitleiste.md` (Anlass mit Verweis auf Ticket 06, Entscheidung, Folgen). K2 `src/shared/sessions/native-answer.ts` (`streaming | done`), `native-answer-timeline.ts`; `@tanstack/ai-vue` aus `package.json` und Lockfile entfernt, kein `useChat`/`texts` mehr; `use-native-stream.answers.node.test.ts:27`. K3 kein `tanstack-ai` in `docs/architecture.md` und `eslint.config.js`, nur das Verbot `tanstackAi` bleibt; `tests/lint/grenzen.test.ts:138`. K4 `use-native-stream.answers.node.test.ts:94` (kein zweiter Zustand neben der Zeitleiste), :40,53,82 (Abbruch, Fehler, Journal); grün im Endstand unten. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
