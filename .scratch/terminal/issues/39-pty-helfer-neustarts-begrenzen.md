---
stage: build
---

# 39: PTY-Helfer: Neustarts begrenzen

**What to build:** Der PTY-Helfer unter Windows startet nach einem Absturz nicht mehr endlos neu, sondern höchstens eine feste Zahl von Malen; danach bleibt er aus, und die Terminals zeigen das als Wort.

**Type:** task

**Status:** ready-for-agent

Research: [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 1, Nr. 12 (VS Code: `MaxRestarts = 5`, Herzschlag meldet nur). Bezug: ADR 0008, `src/main/adapters/node-pty/win32/pty.ts`.

## Entwurf

- Heute: Neustart außer bei Absturz in der ersten Sekunde, auch nach drei gescheiterten Starts; kein Herzschlag.
- Entschieden 2026-12-10: höchstens 5 Neustarts in 5 Minuten; nach 5 Minuten ohne Absturz zählt es neu. Danach zeigen die Terminals „Verbindung verloren“ (Entscheidung 8 im Plan Shell) und statt „Neu öffnen“ den Knopf „Neu verbinden“, der den Helfer startet und den Zähler zurücksetzt. Keine eigene Meldung, kein Banner.
- Offen für später: ein Herzschlag wie in VS Code (nur melden), erst wenn ein Hänger nach dem Start beobachtet wird.

## Abnahmekriterien

- [x] Der Helfer startet höchstens 5-mal in 5 Minuten neu; nach 5 Minuten ohne Absturz zählt es neu.
- [x] Danach zeigen betroffene Terminals „Verbindung verloren“ und „Neu verbinden“; der Knopf startet den Helfer neu und setzt den Zähler zurück. Kein Banner, keine Benachrichtigung.
- [x] Texte auf Deutsch und Englisch.
- [x] Tests mit Fake-Helfer für Grenze und Rücksetzen.
- [ ] `npm run check` und `npm run quality:change` grün.


## Comments

- 2026-12-12, Windows-Helfer in `a7e5dbae`, `2f154e46`, `01dbd5ff`, `3b83da27`, `c78c6ae8` und `c6f37e32`. Nach fünf Neustarts in fünf Minuten erfordert der nächste Versuch „Neu verbinden“. Das gilt auch beim interaktiven Start und bei verspäteter Startbestätigung. Vor der Sperre bleibt „Neu öffnen“ für Shells erhalten. Die bestehende Sperre für einen Schreiber ohne Exit-Nachweis gilt weiterhin. Gezielte Tests für den Helfer, die IPC-Route und die Oberfläche bestanden.

- 2026-12-12, Windows x64, unverändertes Paket aus diesem Zweig, echte ConPTY-Shell. Im ersten Versuch lief die Beobachtungsfrist beim vierten Prozessende ab. Im zweiten Versuch wurde vor jedem Abbruch die gestartete Shell und der dem Paket zugeordnete Hilfsprozess geprüft. Nach Abbruch der Helfer 54580, 39804, 5312, 6500 und 39012 erschien jeweils „Neu öffnen“. Nach PID 36452 erschien „Neu verbinden“. Erst die Bestätigung startete Helfer 16600. Protokoll `artifacts/next/budget-repeat.log`.

- 2026-12-12, `npm run check` auf `8c9ba442` mit vier Vitest-Workern bestanden. 719 Dateien, 8.469 Tests bestanden, 34 übersprungen. Build, Einstiegsbudget und Qualität grün. `npm run quality:change -- --base 324d9e2c` ohne neuen Befund. Zuvor scheiterte die Gesamtprüfung an `1 boundary violation` (`sdk-listing.test.ts → session-inventory.ts`, getrennt in `674acb90`), danach an `Unused exports (1): defaultTimeout` (behoben in `8c9ba442`). Der Schnelllauf unter Last meldete `2 failed | 5116 passed` und `Timeout waiting for worker to respond`. Im vollständigen Lauf bestanden diese Tests.

- 2026-12-12, Nach `36f6d446` war `quality:change` gegen `324d9e2c` grün. `npm run check` mit vier Vitest-Workern unter hoher Last meldete `6 failed | 713 passed` und `7 failed | 8463 passed | 34 skipped`. Zwei ESLint-Proben überschritten 30 s, vier Fälle in Setup und Workflow 5 s. Der Explorer-Wächter meldete `expected … to have a length of 3 but got 2`. Wiederholung der betroffenen Dateien mit einem Worker 82/83, nur der Lauf über das gesamte Ticketverzeichnis überschritt erneut 5 s. Protokolle `artifacts/next/check4.log` und `retry4.log`.

- 2026-12-12, Letzter Gesamtversuch auf `36f6d446` mit zwei Workern unter anhaltender CPU-Volllast. `6 failed | 707 passed`, `12 failed | 8409 passed | 34 skipped`, sechs weitere Dateien ohne gestarteten Worker. Die Fehler betrafen Dialog und Workspace-Umschalter, Shell-Lint, Tracker, Setup und Inbox-Prozessabbrüche. Alle 16 betroffenen Dateien aus den beiden letzten Gesamtversuchen einschließlich der sechs fehlenden Worker bestanden danach mit einem Worker (179/179, unveränderte Fristen). Das ist kein grüner Gesamtlauf. `quality:change` Exit 0, wegen fehlender Coverage mit geschätztem CRAP. Protokolle `artifacts/next/check5.log`, `units.log`, `audit5.log`.

- 2026-12-12, Build und Einstiegsbudget nach der Korrektur von terminal/72 separat bestanden. `npm run quality` endete mit 0, übersprang jedoch mangels aktueller Coverage die Prüfung der CRAP-Grenze. Das Kriterium zum Gesamtlauf bleibt für den aktuellen Stand offen.
