---
references:
  - .scratch/testing/issues/24-zeitlimits-unter-last.md
---

# 30: E2E „sucht Sessions … Esc“ hängt von der Reihenfolge ab

**Früher:** `technik/174`

**What to build:** Den E2E-Fall „sucht Sessions … Esc“ in `tests/e2e/fake/22-session-baum.e2e.mjs` so machen, dass er unabhängig davon besteht, welche Datei vorher lief.

**Type:** task

**Status:** wontfix

## Ausgangslage

- Mit `MINIMAP_E2E_GREP="Esc"` schlägt der Fall fehl, wenn er nach `fake/18-datei-suchen` läuft. Einzeln und im kompletten Lauf ist er grün. Beobachtet in app-rahmen/41; dort auch auf dem Stand vor 41 nachgeprüft, also nicht von 41 verursacht.
- Dasselbe Muster gab es bei app-rahmen/34 („Esc schließt nur die Rückfrage zum Beenden“): Der Fall wartete auf einen Zustand, den es nur in einem kurzen Zeitfenster gab; im kompletten Lauf traf er es zufällig. Behoben mit der Bedingung, die auch die App nutzt (Commit `1eae9314`).

## Kriterien

- [x] Ursache gefunden und im Ticket beschrieben (Test oder App).
- [x] Der Fall besteht einzeln, mit `MINIMAP_E2E_GREP="Esc"` und im kompletten Lauf, je dreimal.
- [x] `npm run check` grün.

## Comments

- 2026-12-12, Auf der Basis mit `MINIMAP_E2E_GREP=Esc` reproduziert. Der Fall scheiterte schon im Aufbau an der fehlenden Startseite, nachdem die Dateisuche ein Umgebungsfenster zur Wiederverwendung offen gelassen hatte. `eef0c949` startet die Test-App bei fehlender Startseite neu. Das gemeinsame Gerüst merkt sich außerdem vor dem Öffnen das tatsächliche Startfenster, damit ein Neustart keine veraltete Referenz hinterlässt. Erster Filterlauf 7/7 und Einzellauf 1/1 grün. Im zweiten Filterlauf bestand der Suchfall, zwei andere Fälle scheiterten unter Last beim Öffnen neuer Fenster. Protokolle unter `artifacts/next/`.

- 2026-12-12, `npm run check` auf `8c9ba442` mit vier Vitest-Workern bestanden. 719 Dateien, 8.469 Tests bestanden, 34 übersprungen. Build, Einstiegsbudget und Qualität grün. `npm run quality:change -- --base 324d9e2c` ohne neuen Befund. Zuvor scheiterte die Gesamtprüfung an `1 boundary violation` (`sdk-listing.test.ts → session-inventory.ts`, getrennt in `674acb90`), danach an `Unused exports (1): defaultTimeout` (behoben in `8c9ba442`). Der Schnelllauf unter Last meldete `2 failed | 5116 passed` und `Timeout waiting for worker to respond`. Im vollständigen Lauf bestanden diese Tests.

- 2026-12-12, Drei Einzelläufe und drei vollständige Filterläufe mit `Esc` bestanden (je 1/1 bzw. 7/7). Der Suchfall bestand auch in den ersten beiden Gesamtläufen. Erster Lauf 209/212, Fehler bei Diagnoseexport und zwei Fensterwechseln. Zweiter Lauf 206/212, Fehler beim ersten Fenster, beim Workflow-Status, bei der Rastermessung (548 statt unter 500 ms), zweimal bei vorzeitigem Attach-Ende und beim Shell-Ende (terminal/72). Beide betroffenen Testdateien zu Attach und Shell bestanden einzeln auf `324d9e2c` mit 7/7 und 4/4. Die erste Stufe der Wiederholung auf dem alten Build wurde vor dem ersten Ergebnis für die Reparatur von terminal/72 abgebrochen. Die Stufe mit echter Plattform und nachgebauter CLI bestand mit 4/4 nach dem Warten auf Eingabebereitschaft.

- 2026-12-12, Nach `36f6d446` war `quality:change` gegen `324d9e2c` grün. `npm run check` mit vier Vitest-Workern unter hoher Last meldete `6 failed | 713 passed` und `7 failed | 8463 passed | 34 skipped`. Zwei ESLint-Proben überschritten 30 s, vier Fälle in Setup und Workflow 5 s. Der Explorer-Wächter meldete `expected … to have a length of 3 but got 2`. Wiederholung der betroffenen Dateien mit einem Worker 82/83, nur der Lauf über das gesamte Ticketverzeichnis überschritt erneut 5 s. Protokolle `artifacts/next/check4.log` und `retry4.log`.

- 2026-12-12, Der Suchfall selbst bestand auch im dritten vollständigen Lauf (Fall 142), damit je dreimal einzeln, unter `Esc` und in der gesamten Stufe. Vollständiger Fake-Lauf auf `36f6d446` mit neuem Build 206/212. `exit 3` bestanden, kein IPC-Vertragsfehler mehr. Zwei Fälle zum frühen Attach-Ende, Trace-Export, Rechtsklick, Popup-Teilung und Inbox-Neustart fehlgeschlagen. Dieselben sechs Fälle gezielt auf `324d9e2c` (3/6) und auf `36f6d446` (4/6) wiederholt. Beide Attach-Fälle und der Inbox-Neustart mit 45 s Frist scheiterten auch auf der Basis. Auf diesem Zweig blieben das erste Attach-Szenario und der Inbox-Neustart rot. Die Fixture schreibt den Fehlertext vor dem Exit mit Code 2. Nach 150 ms Ruhe zählt er bereits als erstes Bild. Bei späterem Prozessende erscheint der Hinweis deshalb am laufenden Terminal statt am Startschritt. Keine Frist oder Erwartung gelockert. Siehe `artifacts/next/all-e2e.log`, `retest-324d9e2c.log` und `retest-current.log`.

- 2026-12-12, Letzter Gesamtversuch auf `36f6d446` mit zwei Workern unter anhaltender CPU-Volllast. `6 failed | 707 passed`, `12 failed | 8409 passed | 34 skipped`, sechs weitere Dateien ohne gestarteten Worker. Die Fehler betrafen Dialog und Workspace-Umschalter, Shell-Lint, Tracker, Setup und Inbox-Prozessabbrüche. Alle 16 betroffenen Dateien aus den beiden letzten Gesamtversuchen einschließlich der sechs fehlenden Worker bestanden danach mit einem Worker (179/179, unveränderte Fristen). Das ist kein grüner Gesamtlauf. `quality:change` Exit 0, wegen fehlender Coverage mit geschätztem CRAP. Protokolle `artifacts/next/check5.log`, `units.log`, `audit5.log`.

- 2026-12-12, Build und Einstiegsbudget nach der Korrektur von terminal/72 separat bestanden. `npm run quality` endete mit 0, übersprang jedoch mangels aktueller Coverage die Prüfung der CRAP-Grenze. Das Kriterium zum Gesamtlauf bleibt für den aktuellen Stand offen.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code.

- 2026-12-13: Aufgegangen in [suche/07](../../suche/issues/07-suchfelder-der-seitenleiste-entfernen.md). Das Suchfeld im Session-Baum entfällt mit der App-Suche; der E2E-Fall in `22-session-baum.e2e.mjs` prüft dort jetzt `/` mit dem Reiter „Sessions“ der App-Suche. Die auf `main` gefundene Ursache (fehlende Startseite nach `fake/18-datei-suchen`, behoben in `eef0c949`) bleibt mit dem Merge erhalten und gilt auch für den neuen Fall. Deshalb wontfix statt weiterer Arbeit an diesem Ticket.
