Minimap hat {{project}} eben für die Arbeit mit Agenten und dem Workflow-Board eingerichtet. Hilf mir, die Einrichtung zu prüfen und zu vervollständigen.

1. Lies `.minimap/setup.json`, um zu sehen, welche Dateien angelegt, ergänzt oder unverändert gelassen wurden. Lies dann die Agenten-Datei (`AGENTS.md` oder `CLAUDE.md`), `GLOSSARY.md`, `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`, `docs/agents/domain.md`, `.minimap/workflow.json` und `.minimap/templates/`. Sieh dich im Projekt selbst um (README, Build-Dateien, Aufbau des Codes).
2. Befrage mich, immer nur eine Frage auf einmal, und warte jeweils auf die Antwort:
   - Was ist das Projekt, wer nutzt es, und worauf kommt es an?
   - Mit welchen Befehlen wird es gebaut, getestet und geprüft?
   - Welche Fachbegriffe sollen Agenten verwenden, welche vermeiden?
   - Welche Features (Produktbereiche) gibt es? Jedes bekommt einen Ordner unter `{{tickets}}/` mit `spec.md`.
   - Passen Spalten und Status des Boards in `.minimap/workflow.json` zu unserer Arbeitsweise?
   - Welche Skills oder Werkzeuge nutzen Sessions in diesem Projekt?
3. Schreib die Antworten dorthin, wo sie hingehören: Agenten-Datei, `GLOSSARY.md`, `{{tickets}}/<feature>/spec.md`. Halte dich an die Formate in `docs/agents/issue-tracker.md`. Ändere Dateien, die die Einrichtung übersprungen hat, nicht ohne Rückfrage.
4. Prüfe, dass nichts sich widerspricht: Der Basisordner in `.minimap/workflow.json` ist `{{tickets}}`, `docs/agents/issue-tracker.md` nennt denselben Ordner, und die Agenten-Datei verweist auf `docs/agents/`.
5. Fasse am Ende zusammen, was du geprüft und geändert hast und was offen ist. Gibt es unter `{{tickets}}/` das Ticket „Einrichtung prüfen“, hake seine erfüllten Kriterien ab und notiere den Rest unter `## Comments`.
