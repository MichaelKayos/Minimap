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

- 2026-12-12, `d47c34ae` vereinheitlicht das geprüfte Lesen der App-Daten für Layout und Arbeitsbereiche. Fehler bleiben von einer fehlenden Datei unterscheidbar. Ein fehlgeschlagenes Lesen wird am gemeinsamen Einstieg als `app-data.read` protokolliert. Die Sicherung der letzten gültigen Anordnung bleibt erhalten.

- 2026-12-12, `npm run check` auf `8c9ba442` mit vier Vitest-Workern bestanden. 719 Dateien, 8.469 Tests bestanden, 34 übersprungen. Build, Einstiegsbudget und Qualität grün. `npm run quality:change -- --base 324d9e2c` ohne neuen Befund. Zuvor scheiterte die Gesamtprüfung an `1 boundary violation` (`sdk-listing.test.ts → session-inventory.ts`, getrennt in `674acb90`), danach an `Unused exports (1): defaultTimeout` (behoben in `8c9ba442`). Der Schnelllauf unter Last meldete `2 failed | 5116 passed` und `Timeout waiting for worker to respond`. Im vollständigen Lauf bestanden diese Tests.

- 2026-12-12, Nach `36f6d446` war `quality:change` gegen `324d9e2c` grün. `npm run check` mit vier Vitest-Workern unter hoher Last meldete `6 failed | 713 passed` und `7 failed | 8463 passed | 34 skipped`. Zwei ESLint-Proben überschritten 30 s, vier Fälle in Setup und Workflow 5 s. Der Explorer-Wächter meldete `expected … to have a length of 3 but got 2`. Wiederholung der betroffenen Dateien mit einem Worker 82/83, nur der Lauf über das gesamte Ticketverzeichnis überschritt erneut 5 s. Protokolle `artifacts/next/check4.log` und `retry4.log`.

- 2026-12-12, Letzter Gesamtversuch auf `36f6d446` mit zwei Workern unter anhaltender CPU-Volllast. `6 failed | 707 passed`, `12 failed | 8409 passed | 34 skipped`, sechs weitere Dateien ohne gestarteten Worker. Die Fehler betrafen Dialog und Workspace-Umschalter, Shell-Lint, Tracker, Setup und Inbox-Prozessabbrüche. Alle 16 betroffenen Dateien aus den beiden letzten Gesamtversuchen einschließlich der sechs fehlenden Worker bestanden danach mit einem Worker (179/179, unveränderte Fristen). Das ist kein grüner Gesamtlauf. `quality:change` Exit 0, wegen fehlender Coverage mit geschätztem CRAP. Protokolle `artifacts/next/check5.log`, `units.log`, `audit5.log`.
