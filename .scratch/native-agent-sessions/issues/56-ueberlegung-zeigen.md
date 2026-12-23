---
stage: verify
---

# 56: Überlegung des Modells als ruhige Zeile zeigen

**What to build:** Nimm die Überlegung (Reasoning/Thinking) der Provider als eigene Ereignisart auf und zeige sie im nativen Chat als eingeklappte Zeile mit Statuswort und Dauer.

**Type:** task

**Blocked by:** —

**Status:** needs-triage

[Recherche AI Elements Vue und vue-llm, Empfehlung 2](../research/2026-12-20-ai-elements-vue-und-vue-llm.md) · Stellen heute: `src/main/adapters/claude-native/messages.ts` (Zeile 55–57), `src/main/adapters/codex/turn.ts` (Zeile 125–128), `src/shared/sessions/native-session.ts` (Zeile 65–92)

## Entscheidung

Orchestrator-Vorgabe vom 20.12.2026 (Nutzer: „erstelle für alle empfehlungen ein ticket und nimm sie mit auf im inkrement“; die Frage zeigen/nur Dauer/nichts blieb offen): Die Zeile ist eingeklappt und zeigt Statuswort und Dauer; der Text der Überlegung öffnet sich nur auf Klick. Kein Shimmer, kein selbsttätiges Auf- oder Zuklappen. Die Überlegung wird wie Antworttext im Journal der Session gehalten, mit derselben Größengrenze. Ändert der Nutzer die Vorgabe, gilt seine.

## Abnahmekriterien

- [ ] `native-session.ts` hat eine Ereignisart für Überlegung, mit Valibot-Schema. Claude-, Codex- und Gemini-Adapter bilden ihre Überlegung darauf ab; ein Provider ohne Überlegung liefert keine Zeile.
- [x] Die Zeile zeigt während des Laufs das Statuswort („überlegt“) und danach die Dauer; Texte nur aus den Katalogen de/en, keine erklärenden Hinweistexte.
- [x] Aufklappen ist mit Tastatur erreichbar und wird angesagt; der Inhalt wird nicht je Fragment angesagt. Folgen ans Ende und Lesepunkt bleiben unverändert.
- [ ] Tests mit Fake-Providern: Überlegung vor Text, ohne Text, abgebrochener Lauf, Neustart aus dem Journal, Größengrenze.

## Comments

- 21.12.2026 (Gesamtreview, Nutzerentscheidung „Ollama auf reasoning“): Ollama meldet seine Denkschritte jetzt auch als `reasoning` mit `observedAt` und leerem Text an Beginn und Ende (`src/main/adapters/ollama/run.ts`); der Sonderweg `thinking-delta` in Zeitleiste, `NativeActivity.vue` und Warteschlange ist entfernt, ebenso das Wort „Denken“. Gespeicherte `thinking-delta`-Ereignisse bleiben lesbar: Das Schema bildet sie beim Lesen 1:1 auf `reasoning` mit derselben Folgenummer und `observedAt: 0` ab (`native-session.ts`), darum zeigt eine alte Überlegung „Überlegt · 0 s“. Bricht eine Ollama-Antwort ab, fehlt die Endmarke; die Zeile endet als unterbrochen. Tests: `tests/unit/main/adapters/ollama/run.test.ts`, `loop.test.ts`, `tests/unit/main/sessions/native-store.test.ts` (altes Journal, `fixtures/native-agent-sessions/journal-thinking-delta.json`), `native-timeline.node.test.ts`, `NativeChat.ollama.test.ts`.

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K2 `NativeReasoning.vue:10-17`, Kataloge `src/shared/i18n/{de,en}/native-reasoning.ts`; `NativeReasoning.test.ts:17,52`. K3 `<details>` ohne Live-Region; `NativeReasoning.test.ts:29`, `NativeChat.reading.test.ts:394` (50 Fragmente nicht angesagt, Lesepunkt unverändert). Abweichung: Ollama zeigt seine Denkschritte als `reasoning` („Überlegt“) und weicht damit von ollama-integration/08 ab (siehe Kommentar oben). K1 offen (Nutzerentscheidung 21.12.): Schema (`native-session.ts:70-76`), Claude (`claude-native/messages.ts:135-170`), Codex (`codex/reasoning.ts:14`, Deltaform angenommen, nicht aufgezeichnet) und Ollama (`ollama/run.ts:94-118`) bilden ab, Gemini nicht, weil es keine native Gemini-Session gibt; Folgeticket 93-gemini-native-session. K4 offen: vor Text, ohne Text, Abbruch und Journal belegt (`native-reasoning.node.test.ts:39,62,75`, `tests/unit/main/sessions/native-reasoning.test.ts:36`), Größengrenze nur für Claude und Codex (`claude-native/reasoning.test.ts:79`, `codex/reasoning.test.ts:43`); Ollama hängt ohne Gesamtgrenze an (`run.ts:112-117`), Gemini fehlt (93). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
- 2026-12-21, Nachtrag: Kriterium 4, Ollama-Teil erfüllt: Größengrenze je Lauf wie bei Claude und Codex (`src/main/adapters/ollama/run.ts`, `tests/unit/main/adapters/ollama/run.test.ts:70`). Offen bleibt der Gemini-Teil (93), darum kein Häkchen.
