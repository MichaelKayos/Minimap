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

- [ ] Deterministische Fälle mit langen Zeilen, Resize, Rollback des Scrollers und Unicode prüfen den bestehenden Auswahl- und Kopierpfad.
- [ ] Für vorhandene Dateilinks gleiche Namen in mehreren zulässigen Ordnern, Umbruch, Zeile und Spalte, fehlende Ziele und heutige Umgebungsgrenzen prüfen.
- [ ] Shell-Weblinks und Claude-Dateilinks behalten ihren bisherigen Umfang, ihr sichtbares Verhalten und ihre Tastaturwege.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P2.2 Nr. 1–2; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 3 (9d5b3471), Prüfung am Ende.
