# 09: Momentaufnahme für das Team

**What to build:** Auf Wunsch schreibt Minimap die Summen dieses Rechners als Momentaufnahme ins Repo. Andere sehen dann die Kosten des ganzen Teams je Ticket und Feature.

**Type:** task

**Blocked by:** 05, 06

**Status:** needs-triage

## Abnahmekriterien

- [ ] Wo die Momentaufnahme liegt, ist entschieden: unter `.minimap/usage/<Rechner-oder-Nutzer>.json` oder in der Frontmatter der Tickets. Beim Bauen ist mit dem Nutzer zu klären, was weniger Konflikte in Git macht.
- [ ] Sie enthält nur Summen (je Ticket, Session, Modell und Tag), keine Prompts oder Inhalte. Wie Personen oder Rechner gekennzeichnet werden, entscheidet der Nutzer (Datenschutz).
- [ ] Geschrieben wird nur auf ausdrücklichen Klick („Für das Team speichern“), nie im Hintergrund.
- [ ] Die Ansicht „Kosten“ führt die Momentaufnahmen anderer mit den eigenen Summen zusammen, ohne Sessions doppelt zu zählen (Schlüssel: Session-ID). Wahlweise zeigt sie „nur ich“ oder „Team“.
- [ ] Das Format ist in `docs/agents/issue-tracker.md` beschrieben.

## Comments
