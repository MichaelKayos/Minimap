---
stage: build
---

# 61: Anhängen und Session-Stopp abschließend synchronisieren

**What to build:** Ein begonnenes Anhängen kann nach einer verspäteten Prüfung noch eine PTY starten, obwohl dieselbe Session gerade beendet wird.

**Type:** bug

**Status:** ready-for-agent

Priorität P0. [Bestätigter Plan](../../terminal/research/terminal-session-p0-lebenszyklus.md).

## Was passiert

Ein begonnenes Anhängen kann nach einer verspäteten Prüfung noch eine PTY starten, obwohl dieselbe Session gerade beendet wird.

## Was passieren sollte

Die letzte Freigabe berücksichtigt den aktuellen Stopp, Fensterbereich und Versuch. Nach einem erfolgreichen Beenden erhält ein älteres Anhängen keine Freigabe.

## Schritte zum Nachstellen

Attach nach dem Lookup an einer zurückgehaltenen Prüfung anhalten, den Stopp für dieselbe Session beginnen und die Prüfung danach abschließen. Auch einen vollständig zwischen Prüfung und finaler Freigabe liegenden Stopp abdecken.

## Entwurf

In `nextAccess` den letzten gültigen Versuch und die Stop-Runde atomar gegen die vorhandene Zustandsmaschine prüfen. `createTerminals` führt nur den resultierenden Effekt aus. Die vorhandene Warteordnung für laufende Fortsetzungen bleibt erhalten. Bezug: `sessions/48`, `sessions/50`, `terminal/32`.

## Abnahmekriterien

- [x] Ein zunächst fehlschlagender Reducer- und Main-Test belegt, dass während des Stopps sowie nach einem erfolgreichen Stopp aus einer älteren Anfrage kein Spawn folgt.
- [x] Nach abgebrochenem oder fehlgeschlagenem Stopp kann nur ein noch gewünschter Versuch nach aktuellem Lookup und erneuter Prüfung weitergehen.
- [x] Überholte Prüfungsergebnisse, Fenster-Reload und `/clear` lösen keinen zweiten Schreiber aus. Ein späterer ausdrücklicher Öffnungswunsch nutzt den bestehenden Öffnungsweg.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P0.1 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 1 (`1c9f096e`), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Verspätete Prüfergebnisse, erfolgreicher Stopp, erneute Prüfung nach Abbruch sowie Reload und /clear sind in Reducer und Main abgedeckt. Die native P0-Abnahme steht in terminal/57.

- 2026-12-11, Windows-x64-Paketnachlauf mit echter Claude-Hintergrundsession und aktiver Attach-PTY. Auf der Paketbasis und im neuen Paket durchlief „Session beenden“ die Phasen Rückfrage, Trennen, erneute Abfrage und Beenden. Nach dem erfolgreichen IPC-Ergebnis war die Session auch in der aktiven CLI-Liste weg. Der korrigierte Test verwendete die vollständige Session-ID und wartete auf die erste sichtbare Attach-Ausgabe. Dafür war keine Produktänderung nötig. Die übrige Plattformabnahme steht in [terminal/57](../../terminal/issues/57-prozessbaum-von-hand-pruefen.md).

- 2026-12-11, vollständiges `npm run check` auf Windows x64 für `8297be3e` mit vier Vitest-Workern bestanden (7.947 Tests bestanden, 31 übersprungen). Protokoll und Plattformstand in [terminal/57](../../terminal/issues/57-prozessbaum-von-hand-pruefen.md).
