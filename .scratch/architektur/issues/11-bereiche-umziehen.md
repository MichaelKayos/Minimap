# 11: Bereiche auf den Vertrag umziehen (Arbeitspaket 1.3)

**What to build:** Die Bereiche Sessions, Terminal, Explorer, Vorschau, Suche und Neue Session ziehen auf den Vertrag um, je einer pro Pull Request. Dabei bekommt die API Namensräume (`window.minimap.sessions.list()`). Beide Seiten ändern sich im selben Commit, eine Übergangsschicht braucht es nicht. Befund B2 im [Review](../../../docs/review/review.md). Bezug: [Plan](../../../docs/review/spec.md), Phase 1, Arbeitspaket 1.3.

**Blocked by:** [09](09-vertrag-und-router.md), [10](10-fenster-bereich-und-disposable.md)

**Status:** ready-for-agent

- [ ] Sessions laufen über den Vertrag
- [ ] Terminal läuft über den Vertrag
- [ ] Explorer läuft über den Vertrag
- [ ] Vorschau läuft über den Vertrag
- [ ] Suche läuft über den Vertrag
- [ ] Neue Session läuft über den Vertrag
- [ ] `shared/channels.ts` und `shared/api.ts` sind leer und entfallen
- [ ] `main/index.ts` registriert keinen Handler mehr selbst

## Comments

- Je Bereich ein Pull Request. Das Ticket bleibt offen, bis alle sechs umgezogen sind.
