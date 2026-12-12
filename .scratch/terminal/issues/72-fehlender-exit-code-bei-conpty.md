---
stage: build
---

# 72: Fehlenden Exit-Code unter Windows klären

**What to build:** Nach `exit 3` zeigt die Shell-Kachel unter Last gelegentlich „beendet (Code undefined)“.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Nach `exit 3` zeigt die Shell-Kachel unter Last gelegentlich „beendet (Code undefined)“.

## Was passieren sollte

Feld und Kachel zeigen denselben bestätigten Exit-Code. Eine fehlende Zahl darf weder als erfolgreicher Abschluss gelten noch als „undefined“ erscheinen.

## Schritte zum Nachstellen

Windows x64, Fake-Electron-Lauf mit echtem ConPTY. In [26-shell-ende-schliessen](../../../tests/e2e/fake/26-shell-ende-schliessen.e2e.mjs) den Fall zu `exit 3` unter CPU-Last ausführen. Nach „Neu öffnen“ die Shell im Raster beenden. Im zweiten Komplettlauf am 12. Dezember wurde der Fehler einmal beobachtet, im ersten Lauf bestand der Fall.

## Abnahmekriterien

- [ ] Die Reihenfolge von Prozessende, Schließen der Ausgabeleitung und Exit-Meldung ist mit einem gezielten Test belegt.
- [ ] Bei `exit 3` zeigen Feld und Kachel Code 3, auch nach erneutem Öffnen. Bei fehlendem Code erscheint keine erfundene Zahl.
- [ ] Eine fehlende Prozessbestätigung hebt keine Schreibersperre auf (terminal/70).

## Comments

- 2026-12-12, lokal `artifacts/e2e/run-M6TG3A`, Fall 171. In node-pty 1.2.0-beta.19 liest der Windows-Adapter beim Schließen des Sockets den Exit-Code des Agenten. Ob der Prozess-Callback zu diesem Zeitpunkt schon gelaufen war, ist ungeklärt. Der Test erwartet weiterhin Code 3.

- 2026-12-12, Der Vertragsprüfer meldete `Ereignis shell.exit passt nicht zum Vertrag: exit.code: erwartet number`. Der neue Test reproduzierte neben dem fehlenden Code eine falsche Bestätigung `root-exited`. `36f6d446` behandelt einen fehlenden oder ungültigen Code als Verbindungsverlust ohne Exit-Nachweis. Der öffentliche PTY-Port liefert keine zweite Quelle für den Code. 41 gezielte Tests und ESLint bestanden. Die vier Shell-Fälle auf der Basis `324d9e2c` bestanden in einem separaten Lauf. Die genaue zeitliche Reihenfolge innerhalb der nativen Bibliothek ist weiter ungeklärt.

- 2026-12-12, Nach `36f6d446` war `quality:change` gegen `324d9e2c` grün. `npm run check` mit vier Vitest-Workern unter hoher Last meldete `6 failed | 713 passed` und `7 failed | 8463 passed | 34 skipped`. Zwei ESLint-Proben überschritten 30 s, vier Fälle in Setup und Workflow 5 s. Der Explorer-Wächter meldete `expected … to have a length of 3 but got 2`. Wiederholung der betroffenen Dateien mit einem Worker 82/83, nur der Lauf über das gesamte Ticketverzeichnis überschritt erneut 5 s. Protokolle `artifacts/next/check4.log` und `retry4.log`.

- 2026-12-12, Im vollständigen Fake-Lauf nach der Korrektur bestand der Fall `exit 3` einschließlich erneutem Öffnen. Keine Verletzung des IPC-Vertrags. Nachweis der nativen Reihenfolge und grüner Gesamtlauf bleiben offen. Die fehlgeschlagenen Fälle sind bei technik/174 dokumentiert.

- 2026-12-12, Letzter Gesamtversuch auf `36f6d446` mit zwei Workern unter anhaltender CPU-Volllast. `6 failed | 707 passed`, `12 failed | 8409 passed | 34 skipped`, sechs weitere Dateien ohne gestarteten Worker. Die Fehler betrafen Dialog und Workspace-Umschalter, Shell-Lint, Tracker, Setup und Inbox-Prozessabbrüche. Alle 16 betroffenen Dateien aus den beiden letzten Gesamtversuchen einschließlich der sechs fehlenden Worker bestanden danach mit einem Worker (179/179, unveränderte Fristen). Das ist kein grüner Gesamtlauf. `quality:change` Exit 0, wegen fehlender Coverage mit geschätztem CRAP. Protokolle `artifacts/next/check5.log`, `units.log`, `audit5.log`.
