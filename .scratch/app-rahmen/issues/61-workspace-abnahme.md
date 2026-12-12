---
stage: verify
references:
  - .scratch/app-rahmen/specs/gespeicherte-anordnungen.md
---

# 61: Übergreifende Workspace-Abnahme

**What to build:** Übergreifende Workspace-Abnahme, nach den Entscheidungen und dem Clickdummy der Workspace-Spezifikation.

**Type:** task

**Blocked by:** 45, 58, 59, 60

**Status:** ready-for-agent

## Grundlage

[Plan](../specs/gespeicherte-anordnungen.md), Abschnitt 6 F. [Clickdummy](../prototype/gespeicherte-anordnungen/README.md).

## Abnahmekriterien

- [x] Fake-Electron-Tests für Vorlagen, belegte Ansichten, unabhängige Arbeitsanordnung, Neustart und Abbruch bei Entwürfen.
- [x] Politur an schmaler und normaler Fensterbreite prüft bündige Felder, Teiler, Miniaturen, Fokus und Drop-Ziele gegen den Clickdummy.
- [x] Teiler und gleichmäßige Verteilung bleiben per Tastatur erreichbar. Bestehende Detail-, Drag-and-drop- und Pane-Tests laufen weiter.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: dc1a17b8; gebaut in Welle 4, Prüfung am Ende.

- 2026-12-11 – npm run check grün mit 7880 bestandenen Tests in 652 Dateien und 31 plattformbedingten Überspringern. npm run quality:change -- --base 18d48160 grün ohne neue Befunde. npm run build:e2e grün.
- Fake Electron unter Windows: Im vollen Lauf 171 bestanden, 16 fehlgeschlagen und drei nicht ausgeführt. Beide vorübergehenden Fehler und die drei nicht ausgeführten Fälle wurden separat wiederholt. Über alle 190 Fälle sind 174 bestanden und 16 gleichartig auf der PR-Basis 18d48160 fehlgeschlagen. Alle vier Workspace-Fälle sind im vollen Lauf und mit Aufnahmen bestanden.
- dc1a17b8, 736ac50d, b2c12544, 58075acb, 2c7eaa96 und 9a274bab. Die Electron-Bilder bei 1280 und 1030 px wurden mit dem Clickdummy verglichen. Von Hand bleiben echte Terminal-Ausgabe und Größenänderungen bei mehreren Feldern sowie die Systemtasten beider Plattformen.
