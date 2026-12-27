# 17: Tokens von Ollama in den Summen je Ticket

**What to build:** Eine Quelle für das Kostenbuch, die die `usage`-Ereignisse der Ollama-Sessions je Ticket als Tokens zählt, ohne Betrag (G21, G32).

**Type:** task

**Blocked by:** kosten/02, kosten/03, kosten/04, kosten/05, kosten/06, kosten/07

**Status:** needs-triage

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [ ] Läufe einer Ollama-Session an einem Ticket erhöhen dessen Tokens (Prompt, Ausgabe); ein Betrag entsteht nie, die Kosten heißen „lokal“.
- [ ] Unit-Tests mit gespeicherten Läufen aus der nativen Historie.

## Comments
