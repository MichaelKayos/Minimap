# 34: Beim Löschen über Chatarchivierung entscheiden

**What to build:** Ergänze die Löschbestätigung an allen Einstiegen um die Entscheidung zur Archivierung betroffener Inbox-Unterhaltungen.

**Type:** task

**Blocked by:** 33

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q04, Q20, Q23, Q24.

Einstieg über src/shared/agent-inbox/chat-writes.ts, src/renderer/src/stores/inbox-chat-writes.ts, docs/howto/dialog.md. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Ohne gesendete Nachrichten bleibt der normale Löschweg erhalten. Für Haupt-Todo und mitbetroffene Schritte benennt der Dialog alle bereits verwendeten Chats vor der Änderung.
- [ ] Abbrechen verändert weder Todos noch Chats. Behalten löscht nur lokale Todos. Archivieren nutzt ausschließlich die vorhandene Archivoperation für die gewählten Chats und löscht nie Nachrichten.
- [ ] Tests prüfen bereits archivierte Chats, Ablehnung, Teilfehler und laufende Zustellung. Bei Fehler bleibt der lokale Eintrag erhalten, erfolgreiche Teilaktionen werden kenntlich gemacht, Wiederholung ist sicher.
- [ ] Rückgängig stellt lokale Einträge und Zuordnungen wieder her. Ein archivierter Verlauf bleibt als solcher erreichbar.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
