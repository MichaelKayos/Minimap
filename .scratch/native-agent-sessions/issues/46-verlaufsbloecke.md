---
stage: verify
---

# 46: Verlauf um typisierte Inhaltsblöcke ergänzen

**What to build:** Erweitere die bestehende native Timeline um typisierte Inhaltsblöcke, ID-gebundene Aktualisierungen und sichere Textalternativen. Erhalte bestehende Nachrichtenaktionen.

**Type:** task

**Blocked by:**

**Status:** needs-triage

Plan: [E4, E6, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N46](../../agent-driven-interactions/specs/uebergabe.md#chat-46) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Nutzerbeiträge stehen rechts, Antworten und Ergebnisse auf der Leseachse. Bestehende Zitate, Anhänge, Suche, Wiederholung und Abzweigen bleiben erreichbar.
- [ ] Valibot prüft Fremddaten. Eine unbekannte Variante fällt auf lesbaren Text zurück. Markdown, Code, Mathematik und Diagramme haben sichere Darstellungen oder explizite Rückfälle.
- [x] Tests prüfen Duplikate, verspätete Deltas, Abbruch, Sessionwechsel und Wiederöffnung. Historische Beiträge können keine Aktionen eines anderen Laufs auslösen.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `NativeBlock.vue:42,79` (Nutzerbeiträge rechts), `NativeTranscript.blocks.test.ts:60,115` (Zitat und Abzweigen neben Blöcken; Suche, Wiederholung und Anhänge über ihre bestehenden Tests). K3 `native-block-timeline.ts`, `native-blocks/binding.ts`; `native-block-timeline.node.test.ts:35,54,62,100,111` (Duplikate, verspätete Fassung, Abbruch, Sessionwechsel, Wiederöffnung), `native-blocks.test.ts:117` und `NativeTranscript.blocks.test.ts:102` (historische Blöcke binden nicht). K2 offen (Nutzerentscheidung 21.12.): Schema und Rückfälle sind belegt (`native-blocks/index.ts:41,66`, `native-blocks.test.ts`, `native-block-render.test.ts:19-49`), aber kein Adapter unter `src/main` erzeugt `kind: 'block'`; Fremddaten eines Anbieters erreichen die Prüfung nie. Folgeticket 91-anbieter-block-ereignisse. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
