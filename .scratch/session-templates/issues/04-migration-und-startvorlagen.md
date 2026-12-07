# 04: Migration und Startvorlagen

**What to build:** Die drei festen Prompts der Workflow-Konfiguration werden einmalig zu drei Standard-Vorlagen, und bei leerem `.minimap/templates/` bietet Minimap fünf Startvorlagen an.

**Type:** task

**Blocked by:** 02, 03

**Status:** needs-triage

## Abnahmekriterien

- [ ] Beim ersten Start werden `prompt`, `featurePrompt` und `boardPrompt` zu den Vorlagen „Ticket bearbeiten“, „Feature klären“ und „Board testen“, jeweils Standard für ihren Einstieg.
- [ ] Danach liest Minimap die alten Schlüssel nicht mehr.
- [ ] Ist `.minimap/templates/` leer, bietet Minimap die Startvorlagen an: Grilling (`/grilling`), Umsetzen (`/tdd`, Zielspalte Nachprüfen), Review (`/code-review`), Bug-Diagnose (`/diagnosing-bugs`, Standard für „Bug-Ticket“ und „Neuer Bug“), Recherche (`/research`).
- [ ] Tests decken die Migration und das Anlegen der Startvorlagen ab.

## Comments
