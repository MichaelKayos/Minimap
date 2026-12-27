---
stage: verify
---

# 55: Markdown schon beim Streamen darstellen

**What to build:** Zeige die laufende Antwort im nativen Chat blockweise als Markdown: Fertige Blöcke erscheinen sofort gerendert, nur der offene letzte Block bleibt bis zu seinem Ende Klartext.

**Type:** task

**Blocked by:** —

**Status:** needs-triage

[Recherche AI Elements Vue und vue-llm, Empfehlung 1](../research/2026-12-20-ai-elements-vue-und-vue-llm.md) · Stelle heute: [`NativeTranscript.vue`](../../../src/renderer/src/components/sessions/NativeTranscript.vue) (Zeile 50–67)

## Umfang

Nachbau des Musters aus ai-elements `MessageResponse.vue` ohne dessen Abhängigkeit `vue-stream-markdown`: Die Zerlegung in fertige Blöcke und offenen Rest ist ein reines Modul ohne DOM unter `src/renderer/src/sessions/`. Gerendert wird mit dem vorhandenen markdown-it-Weg und `inertHtml`. Der Präfix der fertigen Blöcke wird zwischengespeichert, damit nicht jedes Fragment alles neu rendert.

## Abnahmekriterien

- [x] Fertige Blöcke (Absatz, Überschrift, Liste, Zitat, Tabelle, abgeschlossener Codeblock) erscheinen während des Streamens gerendert. Ein offener Codeblock oder eine unvollständige Liste bleibt bis zum Abschluss Klartext und springt danach nicht um.
- [x] Die Zerlegung ist als `*.node.test.ts` belegt: Grenzfälle offener Zaun, eingerückter Code, Tabelle über mehrere Fragmente, Fragment mitten im Wort. Ein bereits gerenderter Block wird bei neuen Fragmenten nicht erneut gerendert.
- [x] Suche, Lesepunkt (`use-native-reading.ts`), Folgen ans Ende (`use-follow-end.ts`) und die gebündelte Ansage bleiben unverändert; ein Komponententest prüft das beim Streamen.
- [ ] Keine neue Abhängigkeit, kein zweiter Markdown-Parser. Live in der App mit einer gestreamten Antwort mit Überschrift, Liste und Codeblock geprüft.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K2 `streaming-answer.node.test.ts:54,82,92,100,107,121` (offener Zaun, eingerückter Code, Tabelle über Fragmente, Fragment mitten im Wort, gerenderter Block wird nicht neu gerendert). K3 `NativeChat.reading.test.ts:316,369` (Folgen ans Ende, Auswahl, Trefferzähler, gebündelte Ansage, Lesepunkt beim Streamen). K1 offen: Absatz, Liste, Zitat, Tabelle und Codeblock sind belegt (`streaming-answer.ts:21-28`, Test :54,71,82), aber `streaming-answer.ts:70-73` rendert jeden Block einzeln; ein Referenzlink, dessen Ziel in einem anderen Block steht, bleibt beim Streamen Klartext und springt am Laufende um (Review-Fund P2-N3, kein Test). K4 offen: keine neue Abhängigkeit und kein zweiter Parser (`markdown.ts:158`), aber die Live-Prüfung in der App mit gestreamter Antwort fehlt (Review-Fund N55/4). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
- 2026-12-21, Nachtrag: Kriterium 1 erfüllt (`tests/unit/renderer/src/sessions/streaming-answer.node.test.ts:128`, `:144`, `:159`, `:164`): Die fertigen Blöcke werden mit den Linkdefinitionen der Antwort bis zur letzten ganzen Zeile gesetzt, auch aus dem offenen Rest (`streaming-answer.ts`, `renderMessageMarkdown(…, references)`); kommt eine neue Definition dazu, werden sie einmal neu gesetzt. Ein Referenzlink springt am Laufende nicht mehr um, auch wenn die Definition die letzte Zeile ist; eine Definition in einem offenen Codeblock zählt nicht.
