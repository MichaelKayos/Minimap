---
stage: verify
---

# 55: Letzte gültige Anordnung bei Lade- und Schreibfehlern erhalten

**What to build:** Bei fehlgeschlagenem oder unvollständigem Laden sowie fehlgeschlagenem Schreiben bleibt die letzte gültige gespeicherte Anordnung erhalten.

**Type:** task

**Status:** ready-for-agent

Priorität P3. [Bestätigter Plan](../../terminal/research/terminal-session-p3-wiederherstellung.md).

## Entwurf

Den vorhandenen Layout-Store und AppData verwenden. Fehlt ein Ergebnis oder ist es noch nicht autoritativ, darf es kein leeres Speichern auslösen. Eine fehlgeschlagene Revision zählt intern nicht als bestätigt. Bezug: `app-rahmen/43`, `app-rahmen/46`, `terminal/48`.

## Abnahmekriterien

- [x] Renderer- und Main-Tests unterscheiden fehlendes, ausstehendes, beschädigtes, erfolgreich geladenes und ausdrücklich geleertes Layout. Nur ein gültiger Leerstand darf den bisherigen Eintrag löschen.
- [x] Fehler beim Schreiben, verspätete Revision und Scope-Dispose erhalten die letzte lesbare Fassung. Der bestehende Quit bleibt zeitlich begrenzt.
- [x] Die vorhandene Anordnung, gespeichertes Dateiformat und Auflösung aktueller Shell-Referenzen bleiben kompatibel. Ein Kaltstart erzeugt keine Shell aus alten Layoutdaten.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P3.1 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 4 (bbd39389), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Layout-Tests belegen, dass Lade- und Schreibfehler, verspätete Revisionen und Scope-Wechsel den letzten gültigen Stand erhalten. Quit-Vertrag und Kaltstart bleiben in den Tests erhalten. Offener P2-Befund zur Wiederaufnahme des Speicherns: Nach fehlgeschlagener autoritativer Abfrage bleibt das Schreiben bis zu einem neuen Renderer-Bereich gesperrt.
- 2026-12-11: 56 und 59 erweitern den vorhandenen Speicher für dauerhafte Plätze und benannte Ansichten. Sie sichern neue Bibliotheksschreibvorgänge und erhalten gespeicherte Referenzen bei fehlenden Inhalten. Die allgemeine Fehlerbehandlung der bisherigen unbenannten Anordnung und das Quit-/Revisionsverhalten bleiben in 55.
