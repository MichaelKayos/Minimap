---
stage: build
---

# 01: Handbuch aus dem Manifest bauen

**What to build:** Der Build prüft das Manifest und liefert die ausgewählten Artikel und Medien mit der App aus.

**Type:** task

**Status:** ready-for-agent

## Ausgangslage

Grundlage sind das Manifest in der Spezifikation und das Beispiel im Clickdummy. Die produktiven Pfade beginnen am Repo-Stamm.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] `user-manuals-manifest.json` im Repo-Stamm beschreibt `articles` mit eindeutiger `id`, einem der vier Typen und `files.en` sowie optional `files.de`. Die Reihenfolge je Typ bleibt erhalten.
- [ ] Die Prüfung mit Valibot meldet bei ungültigen Einträgen den Eintrag und den Grund. Fehlende H1, unbekannte Typen, doppelte IDs, mehrdeutige Dateizuordnungen und fehlende angegebene Dateien stoppen den Build.
- [ ] Medien und Links werden relativ zur Quelldatei aufgelöst. Ausbrüche aus dem Repo, fehlende lokale Medien und Links auf nicht aufgeführte Artikel scheitern mit Quellpfad und Ziel.
- [ ] Entwicklungsstart und Paket nutzen dieselbe Auswahl. Nur aufgeführte Artikel und ihre Medien werden als Handbuch ausgeliefert. Weder Netzwerk noch Projektordner sind zum Lesen nötig.
- [ ] Automatisierte Tests prüfen gültige und fehlerhafte Beispieldaten einschließlich fehlender optionaler Übersetzung. Ein kleiner gültiger Artikel ermöglicht den Build vor der vollständigen Redaktion.

## Comments

- eb1afcba6, gebaut in Welle 1, Prüfung am Ende.
