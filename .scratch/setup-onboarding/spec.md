---
title: "Setup & Onboarding"
description: "Einen Ordner für die Arbeit mit Agenten einrichten und neue Nutzer durch die ersten Schritte mit Minimap führen."
epic: "releasing-and-publishing"
---

# Setup & Onboarding

Der Bereich umfasst alles, was einen Ordner für Minimap und Claude Code vorbereitet und neue Nutzer in die App führt: „Projekt einrichten …“ mit Dialog und Hinweis, die Dateien der Einrichtung (Agenten-Datei, `GLOSSARY.md`, `docs/agents/`, Ticket-Ordner, `.minimap/workflow.json`, Startvorlagen, `.minimap/setup.json`), ihre Sprache und die Einrichtungs-Session danach. Das Format von `.minimap/setup.json` steht in `docs/agents/issue-tracker.md` unter „Setup record“.

Die Tickets 01 bis 05 kamen am 2026-12-08 aus `app-rahmen` (früher 22 bis 26). Jedes nennt unter **Früher:** seine alte Nummer.

## Entscheidungen für den [Entwurf der lokalen Einrichtung](issues/08-lokaler-arbeitsbereich.md)

1. Der Projektordner bleibt als freigegebener Stand `main` geschützt. Minimap öffnet daneben eine eigene Arbeitskopie für die Person auf `workspace/<name>`.
2. Menschen und Agenten beginnen jeweils mit einer eigenen Kopie von `main`. Die Person prüft lokale Pull Requests der Agenten und übernimmt sie in ihren Zweig. Für `main` stellt sie einen weiteren Pull Request. Die Einrichtung setzt weder Git noch GitHub voraus.

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Vorschläge, keine Entscheidungen; die Research-IDs stehen in Klammern.

- **Einrichtung ohne Umbau** (R05, US08): vor dem Schreiben zeigen, welche Dateien entstehen und was sich an vorhandenen ändert; vorhandene Regeln bleiben; wiederholbar ohne Überschreiben; kein Konto für Minimap. Vieles davon ist gebaut (Dialog, `setup.json`, Marker); offen sind `03` und `05`.
- **Erstnutzung** (R04): Abnahme auf einem sauberen Rechner in `release/03`; Zeit bis zum ersten Ergebnis in der Probe `release/07`.
- **Beispielprojekt** (11.2): ein Ordner ohne Kundendaten zum Ausprobieren, mit Tickets, die das Board zeigen.

## Tickets

[issues/](issues/)
