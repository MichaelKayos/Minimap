# 04: Migration und Startvorlagen

**What to build:** Ohne Repo- und lokale Vorlagen nutzt Minimap einen eingebauten Satz (Herkunft „Vorgabe“) aus sechs Startvorlagen und drei Vorlagen aus den bisherigen Prompts; der Reiter „Vorlagen“ legt ihn als Dateien an.

**Type:** task

**Blocked by:** 02, 03

**Status:** needs-triage

## Abnahmekriterien

- [ ] Gibt es weder Repo- noch lokale Vorlagen, gilt ein eingebauter Satz mit Herkunft „Vorgabe“ in der Sprache der App (de/en): Neue Session (Standard für `feature-session`), Grilling (`/grilling`), Umsetzen (`/tdd`, Zielspalte Nachprüfen), Review (`/code-review`), Bug-Diagnose (`/diagnosing-bugs`, Standard für `bug-ticket` und `new-bug`), Recherche (`/research`), dazu Ticket bearbeiten (Standard für `ticket` und `new-ticket`), Feature klären (Standard für `new-feature`) und Feature testen.
- [ ] Ticket bearbeiten, Feature klären und Feature testen übernehmen den Text aus `prompt`, `featurePrompt` und `boardPrompt` der Workflow-Konfiguration, wenn dort einer steht.
- [ ] Bietet keine Datei-Vorlage einen Einstieg an, gilt dafür die eingebaute Vorgabe; kein Einstieg bleibt ohne Vorlage.
- [ ] Eine Funktion legt den eingebauten Satz als Dateien an, wahlweise in `.minimap/templates/` oder lokal; vorhandene Dateien bleiben unangetastet. Danach werden `prompt`, `featurePrompt` und `boardPrompt` nicht mehr gelesen und nicht mehr in `workflow.json` geschrieben.
- [ ] Tests decken den eingebauten Satz, die Übernahme der alten Prompts, die Vorgabe für leere Einstiege und das Anlegen ab.

## Comments
