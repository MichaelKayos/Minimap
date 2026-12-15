# 29: Task-Assistent und Empfänger aus der Inbox wählen

**What to build:** Ergänze die Chat-Einstellungen und eine wiederverwendbare Empfängerauswahl mit den echten Inbox-Profilen.

**Type:** task

**Blocked by:** 26, agent-inbox/34

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q18, Q20, Q21, Q24.

Einstieg über #settings=details, src/renderer/src/components/agent-inbox, .scratch/agent-inbox/specs/agent-inbox-v2.md. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Ohne Task-Assistenten führt eine explizite Aktion in die bestehende Einrichtung mit Leserechten. Allein Öffnen, Abbrechen und Neustart legen keine Dateien oder Profile an. Keine bestehenden Profile überschreiben.
- [ ] Die Auswahl kennt erlaubte Profile, manuelle Aktivierung und fehlende Rechte. Einzelauswahl, Hinzufügen, Entfernen und @ funktionieren per Tastatur. Keine implizite Runde.
- [ ] Tests mit Fake-Profilen prüfen Standard für neue Chats, entfernten Agenten, bestehende Empfänger und Umgebungswechsel. Die Pfadfreigabe ist speicherbar.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
