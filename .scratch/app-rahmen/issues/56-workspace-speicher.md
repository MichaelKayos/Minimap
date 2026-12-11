---
stage: verify
references:
  - .scratch/app-rahmen/specs/gespeicherte-anordnungen.md
---

# 56: Workspace-Vertrag und persistente Bibliothek

**What to build:** Workspace-Vertrag und persistente Bibliothek, nach den Entscheidungen und dem Clickdummy der Workspace-Spezifikation.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

## Grundlage

[Plan](../specs/gespeicherte-anordnungen.md), Abschnitt 5 und 6 B. [Clickdummy](../prototype/gespeicherte-anordnungen/README.md).

## Abnahmekriterien

- [x] Der bestehende Layout-Vertrag akzeptiert v1-Lesestände. Dauerhafte freie Plätze und feste Geometrie werden optional ergänzt.
- [x] Geometrievorlagen ohne Inhaltsreferenzen gelten profilweit. Benannte Ansichten mit Inhaltsreferenzen, Fokus und Anteilen gelten je Umgebung.
- [x] Valibot prüft Grenzen und gespeicherte Einträge. Atomare Änderungen je ID melden Schreibfehler und bewahren die letzte gültige Fassung. Unabhängige Einträge überschreiben sich nicht.
- [x] Tests decken v1, freie Plätze, ungültige Einträge und Schreibfehler ab.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: 5ee9d941, 97ef991c, bcba3ae3; gebaut in Welle 1, Prüfung am Ende.

- 2026-12-11 – npm run check grün mit 7880 bestandenen Tests in 652 Dateien und 31 plattformbedingten Überspringern. npm run quality:change -- --base 18d48160 grün ohne neue Befunde. npm run build:e2e grün.
- Fake Electron unter Windows: Im vollen Lauf 171 bestanden, 16 fehlgeschlagen und drei nicht ausgeführt. Beide vorübergehenden Fehler und die drei nicht ausgeführten Fälle wurden separat wiederholt. Über alle 190 Fälle sind 174 bestanden und 16 gleichartig auf der PR-Basis 18d48160 fehlgeschlagen. Alle vier Workspace-Fälle sind im vollen Lauf und mit Aufnahmen bestanden.
- 5ee9d941, 97ef991c, bcba3ae3 und 116c7b1c. Valibot, die vier Layoutkanäle und Altformat, Schreibfehler und Ordnergrenzen sind getestet.
