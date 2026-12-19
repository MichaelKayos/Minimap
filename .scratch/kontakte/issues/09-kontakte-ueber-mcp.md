# 09: Kontakte lesend über das Inbox-MCP

**What to build:** Ein lesendes Werkzeug `list_contacts` im Inbox-MCP, damit Agenten wissen, wer im Projekt mitarbeitet.

**Type:** task

**Blocked by:** 02

**Status:** needs-triage — wartet auf Abnahme des Clickdummys 01

[Plan](../spec.md) V11 · [MCP-Vertrag](../../agent-inbox/specs/inbox-v2-vertrag.md#mcp--vorgeschlagener-vertrag)

## Abnahmekriterien

- [ ] `list_contacts` liefert ID, Art, Name, Rolle, Adresse und verknüpften Agenten mit `cursor`, `limit` und `next_cursor`; E-Mail und Profiltext nur auf ausdrückliche Anfrage je Kontakt.
- [ ] Antworten haben `value` oder `reason` aus einer geschlossenen Menge.
- [ ] Es gibt kein schreibendes Kontaktwerkzeug; die Antwort gewährt keine Ziele oder Rechte (Test).

## Comments
