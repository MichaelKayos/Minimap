---
stage: verify
references:
  - .scratch/app-rahmen/specs/gespeicherte-anordnungen.md
---

# 59: Arbeitsanordnung, Vorlagendraft und benannte Ansichten

**What to build:** Arbeitsanordnung, Vorlagendraft und benannte Ansichten, nach den Entscheidungen und dem Clickdummy der Workspace-Spezifikation.

**Type:** task

**Blocked by:** 56, 57

**Status:** ready-for-agent

## Grundlage

[Plan](../specs/gespeicherte-anordnungen.md), Abschnitt 3–6 C/D/E. [Clickdummy](../prototype/gespeicherte-anordnungen/README.md).

## Abnahmekriterien

- [x] Die aktive Ansicht, unbenannte Arbeitsanordnung und angewandte Vorlage haben getrennte Arbeitsstände. Anlegen einer View kopiert den aktiven Stand.
- [x] Speichern, Wechseln, Umbenennen, Duplizieren und Löschen verwenden stabile IDs. Aktive Ansicht merkt nur eigene Änderungen. Auswahl der bereits aktiven Ansicht lässt Zoom und Arbeit stehen.
- [x] Anwenden übernimmt Inhalte baumgeordnet nur bei ausreichender Kapazität, oder öffnet leere Plätze. Ein geänderter Vorlagenentwurf wird durch eine bewusste Auswahl geschützt.
- [x] Wiederherstellung liest Altstände, erhält Fokus und Anteile. Fehlende Inhalte bleiben mit füllbarem Platz ohne Start; fehlende Referenzen überstehen automatische Speicherung.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: 8f3ebc17, a1240da3; gebaut in Welle 2, Prüfung am Ende.

- 2026-12-11 – npm run check grün mit 7880 bestandenen Tests in 652 Dateien und 31 plattformbedingten Überspringern. npm run quality:change -- --base 18d48160 grün ohne neue Befunde. npm run build:e2e grün.
- Fake Electron unter Windows: Im vollen Lauf 171 bestanden, 16 fehlgeschlagen und drei nicht ausgeführt. Beide vorübergehenden Fehler und die drei nicht ausgeführten Fälle wurden separat wiederholt. Über alle 190 Fälle sind 174 bestanden und 16 gleichartig auf der PR-Basis 18d48160 fehlgeschlagen. Alle vier Workspace-Fälle sind im vollen Lauf und mit Aufnahmen bestanden.
- 8f3ebc17, a1240da3, dc880b79 und d2be9ae4. Benannte Ansichten und der unbenannte Stand sind nach einem Neustart getrennt erreichbar. Bei häufigen automatischen Änderungen werden Schreibvorgänge noch nicht zusammengefasst. Ein abgelehnter Aktivierungsschreibvorgang kann sichtbaren und gemerkten Startstand vorübergehend unterscheiden.
