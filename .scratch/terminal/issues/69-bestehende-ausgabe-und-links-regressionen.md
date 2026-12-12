---
stage: build
---

# 69: Vorhandene Terminal-Ausgabe und Links gegen Regressionen absichern

**What to build:** Die bestehenden Scrollback-, Kopier- und Linkpfade für Shell und Claude-Terminal mit gezielten Funktionsregressionen absichern.

**Type:** task

**Status:** ready-for-agent

Priorität P2. [Bestätigter Plan](../../terminal/research/terminal-session-p2-leistung-und-aufmerksamkeit.md).

## Entwurf

Die aktuelle Unterscheidung zwischen Claude-Dateilinks und Shell-Weblinks beibehalten. Bestehende Provider, Pfadprüfung und Terminaltests verwenden. Stream-Parsing und Replay-Ordering sind eigene Tickets.

## Abnahmekriterien

- [x] Deterministische Fälle mit langen Zeilen, Resize, Rollback des Scrollers und Unicode prüfen den bestehenden Auswahl- und Kopierpfad.
- [x] Für vorhandene Dateilinks gleiche Namen in mehreren zulässigen Ordnern, Umbruch, Zeile und Spalte, fehlende Ziele und heutige Umgebungsgrenzen prüfen.
- [ ] Shell-Weblinks und Claude-Dateilinks behalten ihren bisherigen Umfang, ihr sichtbares Verhalten und ihre Tastaturwege.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P2.2 Nr. 1–2; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 3 (9d5b3471), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Die neuen Fake-Electron-Fälle prüfen Unicode, Bildlauf und Kopieren sowie Weblinks der Shell. Dateilink-Tests prüfen Kontext, Umbruch und fehlende bzw. nicht erlaubte Ziele. Historische Dateilink-E2E-Abweichungen wurden auch auf Basis 10cf78cf beobachtet. Native Tastaturwege bleiben offen.

- 2026-12-11, Windows-x64-Messpaket von `4b0781fb`: Die Mausaktivierung von `fixture/source.txt:1:1` im Session-Terminal öffnete die richtige Datei mit der erwarteten Testmarkierung in der Vorschau. Ein Shell-Weblink öffnete die lokale Test-URL im Standardbrowser, dessen Aufruf der Loopback-Server bestätigte. Die Testquelle war ein kontrolliertes Ersatz-CLI. Protokoll in `artifacts/windows-acceptance-4b0781fb/native-ui-rerun.log`. Tastaturwege sowie macOS und Linux bleiben offen.
