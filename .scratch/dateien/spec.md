---
title: "Dateien und Vorschau"
description: "Explorer, Dateisuche, Vorschau für Text, Markdown und HTML, Bearbeiten und Dateien an Sessions übergeben."
---

# Dateien und Vorschau

Der Bereich sammelt die Tickets mehrerer früherer Features. Jedes Ticket nennt unter **Früher:** seine alte Nummer.

## Spezifikationen

- [Markdown lesen, bearbeiten und prüfen](specs/markdown-experience.md) mit [Prüfstand und Tickets](specs/markdown-experience-stand.md) und [interaktivem Clickdummy](prototype/markdown-experience/index.html). Die Lesebreite ist wählbar.

- [HTML-Vorschau: HTML-Dateien gerendert ansehen](specs/html-vorschau.md) (früher `html-vorschau`): HTML-Dateien erscheinen in der Vorschau gerendert wie im Browser, mit laufenden Skripten und einem Umschalter zum Quelltext.
- [Markdown in ganzer Breite](specs/markdown-breite.md) (früher `markdown-breite`): Die Vorschau einer Markdown-Datei nutzt die ganze verfügbare Breite statt einer festen Lesebreite.

Dazu:

- [html-vorschau-plan.md](specs/html-vorschau-plan.md) (früher `html-vorschau/plan.md`)

Tickets aus Features, deren Spezifikation in einem anderen Bereich liegt:

- `session-app` ([Spezifikation](../sessions/specs/session-app.md)): 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 13, 14, 23 (21 und 22 sind jetzt testarchitektur/57 und 58)

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Vorschläge, keine Entscheidungen; die Research-IDs stehen in Klammern.

- **Volltextsuche** (G14): projektweit über Markdown, Tickets und Specs, auf Wunsch auch Transkripte, mit Filtern und klaren Regeln für Umfang und Datenschutz. `PRODUCT.md` schließt sie für Version 1 aus; Kandidat für danach.
- **Kein Datenverlust** (R06): Regressionen für gleichzeitige Änderung, Schließen ohne Speichern, Mehrfachlöschen, Symlinks und Junctions zählen zu den Freigabekriterien in [Early-Access-Release](../release/spec.md).
