---
stage: verify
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

- [x] Die Reihenfolge von Prozessende, Schließen der Ausgabeleitung und Exit-Meldung ist mit einem gezielten Test belegt.
- [x] Bei `exit 3` zeigen Feld und Kachel Code 3, auch nach erneutem Öffnen. Bei fehlendem Code erscheint keine erfundene Zahl.
- [x] Eine fehlende Prozessbestätigung hebt keine Schreibersperre auf (terminal/70).

## Comments

- 2026-12-12, lokal `artifacts/e2e/run-M6TG3A`, Fall 171. In node-pty 1.2.0-beta.19 liest der Windows-Adapter beim Schließen des Sockets den Exit-Code des Agenten. Ob der Prozess-Callback zu diesem Zeitpunkt schon gelaufen war, ist ungeklärt. Der Test erwartet weiterhin Code 3.

- 2026-12-12, Der Vertragsprüfer meldete `Ereignis shell.exit passt nicht zum Vertrag: exit.code: erwartet number`. Der neue Test reproduzierte neben dem fehlenden Code eine falsche Bestätigung `root-exited`. `36f6d446` behandelt einen fehlenden oder ungültigen Code als Verbindungsverlust ohne Exit-Nachweis. Der öffentliche PTY-Port liefert keine zweite Quelle für den Code. 41 gezielte Tests und ESLint bestanden. Die vier Shell-Fälle auf der Basis `324d9e2c` bestanden in einem separaten Lauf. Die genaue zeitliche Reihenfolge innerhalb der nativen Bibliothek ist weiter ungeklärt.

- 2026-12-12, Nach `36f6d446` war `quality:change` gegen `324d9e2c` grün. `npm run check` mit vier Vitest-Workern unter hoher Last meldete `6 failed | 713 passed` und `7 failed | 8463 passed | 34 skipped`. Zwei ESLint-Proben überschritten 30 s, vier Fälle in Setup und Workflow 5 s. Der Explorer-Wächter meldete `expected … to have a length of 3 but got 2`. Wiederholung der betroffenen Dateien mit einem Worker 82/83, nur der Lauf über das gesamte Ticketverzeichnis überschritt erneut 5 s. Protokolle `artifacts/next/check4.log` und `retry4.log`.

- 2026-12-12, Im vollständigen Fake-Lauf nach der Korrektur bestand der Fall `exit 3` einschließlich erneutem Öffnen. Keine Verletzung des IPC-Vertrags. Nachweis der nativen Reihenfolge und grüner Gesamtlauf bleiben offen. Die fehlgeschlagenen Fälle sind bei testing/30 dokumentiert.

- 2026-12-12, Letzter Gesamtversuch auf `36f6d446` mit zwei Workern unter anhaltender CPU-Volllast. `6 failed | 707 passed`, `12 failed | 8409 passed | 34 skipped`, sechs weitere Dateien ohne gestarteten Worker. Die Fehler betrafen Dialog und Workspace-Umschalter, Shell-Lint, Tracker, Setup und Inbox-Prozessabbrüche. Alle 16 betroffenen Dateien aus den beiden letzten Gesamtversuchen einschließlich der sechs fehlenden Worker bestanden danach mit einem Worker (179/179, unveränderte Fristen). Das ist kein grüner Gesamtlauf. `quality:change` Exit 0, wegen fehlender Coverage mit geschätztem CRAP. Protokolle `artifacts/next/check5.log`, `units.log`, `audit5.log`.

- 2026-12-12, Welle 0, Basis `47ca5910c`. 1. Die Schutzlogik aus PR 35 bleibt erhalten. Die echte Windows-Anbindung an node-pty auf beide Leitungen und Exit-Nachweis prüfen. 2. Unbekannte Codes bleiben ohne Schreibfreigabe.

- 2026-12-12, Gebaut in Welle 1, Prüfung am Ende. `a7e904b35`. Drei echte ConPTY-Fälle belegen die voneinander unabhängigen Zeitpunkte von Socket-Ende und Prozessmeldung sowie die getrennten Fehlerkanäle der installierten node-pty-Version. Ohne bestätigten Code keine Freigabe.

- 2026-12-12, `a0e204804` liest bei fehlendem Code nach 250 ms einmal den Zustand desselben PTY-Agenten. Eine wiederverwendete PID ist keine Quelle für einen Exit-Code. Unbekannte Ergebnisse bleiben ohne Prozessnachweis.

- 2026-12-12, Nachprüfung `eccb046de`. Der Helfer liest den Status desselben Agenten alle 5 ms bis höchstens 250 ms nach, längstens bis zur Bestätigung. Solange der Prozess unbekannt bleibt, ist sein belegtes Job-Objekt für Beenden und Shutdown erreichbar. Keine Freigabe über eine erneut aufgelöste PID. 148 fokussierte Unit-Tests, 58 native Windows-Tests und der E2E-Fall zu `exit 3` bestanden. Im ersten Schnelllauf war die leere Destrukturierung im Vitest-Treiber ein Lint-Fehler, behoben in `05be268d1`.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code. Der erste Gesamtlauf meldete viermal `Failed to start threads worker` bei 8.965 bestandenen Tests. Die vier Dateien bestanden auf Basis und Zweig mit je 83/83. Die sechs Zeitüberschreitungen im Schnelllauf betrafen Setup, Epics und die Unix-Simulation. Die drei Dateien bestanden auf beiden Ständen mit je 66/66. Die vier verletzten Testgrenzen und die auffälligen Funktionen im ersten Audit wurden korrigiert.

- 2026-12-13, Auf `a72322a1c` unter Windows x64 bestand `npm run check` im Gesamtlauf mit drei Vitest-Workern. 9.083 Tests bestanden, 36 übersprungen, 773 Dateien. `quality:change -- --base 47ca5910c` bestand. 58 native PTY-Fälle, 14 Browserfälle sowie alle Electron-Stufen bestanden (Fake 215, ein Linux-Fall übersprungen, real 4, sprache 1, englisch 1). `npm run check:full` endete erst beim Paketstarttest mit Exit 1: „App (PID 48348) nach 15 s nicht beendet. Noch laufende Prozesse: Minimap.exe (38824)“. Der isolierte Wiederholungslauf von `node scripts/package/check-package.mjs` bestand ohne Restprozesse. Die Ursache des sporadisch verzögerten Endes ist offen.
