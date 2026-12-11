---
stage: verify
---

# 62: Überholte Session- und Verbindungsereignisse verwerfen

**What to build:** Verzögerte Abfragen und Ereignisse aus einer alten Session- oder Attach-Generation sollen den aktuellen Zustand nicht überschreiben.

**Type:** task

**Status:** ready-for-agent

Priorität P2. [Bestätigter Plan](../../terminal/research/terminal-session-p2-leistung-und-aufmerksamkeit.md).

## Entwurf

Die bestehende Abfrage und Statuspriorität nutzen. CLI-Zustand und PTY-Verbindung intern getrennt zuordnen. Belege aus versionierten CLI-Fixtures verwenden. Bezug: `sessions/49`, `sessions/53`, `sessions/57`, `sessions/58`.

## Abnahmekriterien

- [x] Tests decken älteren CLI-Stand, fehlende und doppelte Daten, Verbindungsabbruch und neue Session-ID mit gleicher Attach-ID nach `/clear` ab.
- [x] Ein verspäteter Snapshot oder PTY-Callback überschreibt keinen neueren Stand und löst keine Navigation zu einer bereits ersetzten Session aus.
- [x] Heutige Statuswörter und bestehende Rangfolge bleiben bei gültiger Eingangsfolge gleich. „Nächste Session, die dich braucht“ behält die geltenden Auswahlregeln.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P2.3 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 3 (a9468888), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Die CLI-Abfragereihenfolge, Lücken und Mehrdeutigkeit bei /clear sowie Attach-Generation und überholte Navigation wurden mit Reducer, Route und Oberfläche geprüft. Statusrangfolge und Auswahlregeln blieben in den Regressionstests erhalten.
