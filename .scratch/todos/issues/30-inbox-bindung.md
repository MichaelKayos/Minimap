# 30: Todo und Inbox-Unterhaltung stabil zuordnen

**What to build:** Implementiere die private Zuordnung von Todo-ID zu Inbox-Stamm und Thread-ID samt Wiederanlauf.

**Type:** task

**Blocked by:** 09, agent-inbox/28

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q02, Q03, Q20, Q24.

Einstieg über src/main/agent-inbox/inbox-root.ts, src/shared/agent-inbox/chat-writes.ts, src/renderer/src/stores/inbox-chat-writes.ts. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Gleichnamige Todos und ihre Schritte haben getrennte IDs. Umbenennen, Neuplanung, Worktree-Wechsel und Neustart erhalten die Zuordnung im selben Stamm.
- [ ] Ein leerer Chat vor Versand ist nur ein Entwurf. Erste Publikation bindet genau einen Thread. Doppelklick, konkurrierende Fenster, Antwortverlust und erneuter Versuch erzeugen keine zweite Publikation oder Unterhaltung. Idempotenz der Inbox nutzen.
- [ ] Tests prüfen fehlenden, verschobenen und archivierten Thread sowie fremden Stamm. Nie anhand des Titels ersetzen. Eine bereits publizierte Unterhaltung bleibt bei verworfenem Todo-Entwurf in der Inbox zugänglich.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
