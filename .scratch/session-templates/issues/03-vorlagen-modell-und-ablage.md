# 03: Vorlagen: Modell und Ablage

**What to build:** Session-Vorlagen werden als Markdown-Dateien unter `.minimap/templates/<name>.md` (Repo) und im Benutzerdatenordner von Minimap unter `templates/` (lokal) gelesen und geschrieben und zu einer Liste mit Herkunft „Repo“/„Lokal“ zusammengeführt.

**Type:** task

**Blocked by:** 01

**Status:** needs-triage

## Abnahmekriterien

- [ ] Eine Vorlage hat Name, Beschreibung, Einstiege (Ticket, Bug-Ticket, Feature, Session im Feature, Neues Ticket, Neuer Bug), Zielspalte und eine Standard-Markierung je Einstieg in der Frontmatter; der Prompt steht als Text darunter.
- [ ] Vorlagen aus `.minimap/templates/` und aus `templates/` im Benutzerdatenordner (neben der lokalen Workflow-Konfiguration, gleiches Dateiformat) werden gelesen; jede trägt ihre Herkunft.
- [ ] Hat eine lokale Vorlage denselben Namen wie eine aus dem Repo, gilt die lokale.
- [ ] Änderungen an den Dateien von außen werden übernommen.
- [ ] Ungültige Dateien werden übersprungen, ohne die übrigen Vorlagen zu verlieren.
- [ ] Das Format ist in `docs/agents/issue-tracker.md` (oder einem eigenen Dokument) beschrieben, „Vorlage“ steht im `GLOSSARY.md`.
- [ ] Tests decken Lesen, Schreiben und Zusammenführen ab.

## Comments
