# 13: Fragen des Orchestrators (Journey G)

**What to build:** Der Orchestrator des Autopilots fragt über die Inbox; Minimap hält seine Session an und setzt sie mit der Antwort per `claude --bg --resume` fort.

**Type:** task

**Blocked by:** 09, 11, always-on-agents/04

**Status:** needs-triage

Plan: [spec.md](../spec.md), Q5, Q16, MI-19. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [ ] Schreibt der Orchestrator eine `question`, erscheint sie als Attention-Item; die freie Session wird angehalten (Q16).
- [ ] Die Antwort setzt genau diese Session mit `claude --bg --resume <id> "<Antwort>"` fort; das Ticket gilt bis dahin als wartend, nicht als *hängengeblieben* (MI-19).
- [ ] Der Dialog „Autopilot“ zeigt das Ticket als *braucht dich* mit „Zur Frage“.
- [ ] e2e mit Ersatz-`claude`: Frage, Antwort, Session läuft weiter.

## Comments
