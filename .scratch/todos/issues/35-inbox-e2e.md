# 35: Asynchrone Todo-Chats durchgängig prüfen

**What to build:** Sichere die vollständige Inbox-Integration mit isolierten Tests und dokumentiere die Grenze zwischen lokalen Todos und versendeten Daten.

**Type:** task

**Blocked by:** 28, 34

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q02, Q07, Q08, Q20, Q21, Q22, Q23, Q24.

Einstieg über docs/howto/e2e-fall.md, docs/electron-testing.md, tests/e2e/fake. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Fake-Ablauf vom fehlenden Profil über die ausdrückliche Einrichtung, zwei Empfänger inklusive manueller Aktivierung, Entwurfswechsel und Versand bis zur Antwort nach Schließen und Neustart.
- [ ] Eine zweite Journey prüft getrennte Chats für Haupt-Todo und Schritt, Ein- und Ausschalten der Pfadfreigabe sowie Abbruch, Behalten und Archivieren beim Löschen. Keine echten Provider oder Nutzerdaten.
- [ ] Tests weisen eine einzige Unterhaltung je ID nach. Eigene Todos bleiben bei deaktivierter Inbox bedienbar. Benutzerhilfe benennt exakt die freigegebenen Daten und die Wirkung von Abbrechen und Löschen.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
