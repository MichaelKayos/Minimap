# 46: Verlauf um typisierte Inhaltsblöcke ergänzen

**What to build:** Erweitere die bestehende native Timeline um typisierte Inhaltsblöcke, ID-gebundene Aktualisierungen und sichere Textalternativen. Erhalte bestehende Nachrichtenaktionen.

**Type:** task

**Blocked by:**

**Status:** needs-triage

Plan: [E4, E6, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N46](../../agent-driven-interactions/specs/uebergabe.md#chat-46) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Nutzerbeiträge stehen rechts, Antworten und Ergebnisse auf der Leseachse. Bestehende Zitate, Anhänge, Suche, Wiederholung und Abzweigen bleiben erreichbar.
- [ ] Valibot prüft Fremddaten. Eine unbekannte Variante fällt auf lesbaren Text zurück. Markdown, Code, Mathematik und Diagramme haben sichere Darstellungen oder explizite Rückfälle.
- [ ] Tests prüfen Duplikate, verspätete Deltas, Abbruch, Sessionwechsel und Wiederöffnung. Historische Beiträge können keine Aktionen eines anderen Laufs auslösen.

## Comments
