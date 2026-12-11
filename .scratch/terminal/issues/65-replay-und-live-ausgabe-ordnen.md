---
stage: verify
---

# 65: Replay und Live-Ausgabe beim Reload ordnen

**What to build:** Der bestehende Shell-Reload soll gepufferte Ausgabe und neue Ausgabe innerhalb der gleichen Verbindung eindeutig und geordnet weitergeben.

**Type:** task

**Blocked by:** 64

**Status:** ready-for-agent

Priorität P1. [Bestätigter Plan](../../terminal/research/terminal-session-p1-bedienung.md).

## Entwurf

Replay und Live-Beginn im bestehenden Shell-Vertrag als Daten markieren, einschließlich leerem Puffer. Im Main die Reihenfolge auch bei synchronem Resize-Output und Exit nachweisen. Renderer verarbeitet die Wiedergabe als solche und bindet Rückrufe an die passende Verbindung. Puffer und 60-Sekunden-Vertrag aus `terminal/48` bleiben maßgeblich.

## Abnahmekriterien

- [x] Fake-PTY mit synchronem Resize-Output und Exit belegt den Puffer vor der Live-Ausgabe und dem Ende. Leerer und abgeschnittener Puffer sind abgedeckt.
- [x] Eine vollständig wiedergegebene Terminalabfrage sendet keine Eingabe an die Shell. Die erste echte Live-Abfrage kann genau einmal beantwortet werden.
- [x] Reload nach 59 s bzw. nach Ablauf bei 61 s mit steuerbarer Uhr prüfen. Gleiche Prozessidentität und bestehende Anzeige gelten beim rechtzeitigen Reload. Kein neuer Text für gekürzte Historie.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P1.1 Nr. 2–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 4 (23fea756), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Main und Renderer prüfen die Reihenfolge von Replay, Resize, Live und Exit sowie Abfragen, leeres Replay, alte Rückrufe und die Grenze 59/61 s. Eine veraltete Liste wiederverbindbarer Shells kann keinen neuen Prozess starten.
