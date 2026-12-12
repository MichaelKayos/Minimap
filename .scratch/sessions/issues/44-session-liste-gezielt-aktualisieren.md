---
stage: build
---

# 44: Session-Liste gezielt aktualisieren (getSessionInfo statt listSessions)

**What to build:** Minimap fragt zwischen zwei vollständigen Abfragen nur die Sessions neu ab, deren Transkript sich geändert hat (`getSessionInfo`), statt jedes Mal `listSessions()` über alle Projekte. Die Liste bleibt dabei inhaltlich gleich, nachgewiesen durch einen Paritätstest.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die volle `listSessions()` läuft beim Start und danach nur noch in größerem Abstand (Vorschlag 30–60 s) als Abgleich; dazwischen mischt Minimap das Ergebnis von `getSessionInfo(id)` für jedes Transkript ein, das `watchTranscripts` als neu oder geändert meldet, und entfernt Sessions, deren Transkript gelöscht wurde.
- [x] Nichts geht verloren: Startseite (Status aller zuletzt geöffneten Ordner), Sessions in Unterordnern der Umgebung (`isInside`), neue, umbenannte, archivierte (SDK und Desktop-App) und gelöschte Sessions, Fortsetzungen nach `/bg` (`replaces`), `cwdInEnvironment`, `sessionInEnvironment`.
- [x] Liefert `getSessionInfo` `undefined` (keine Zusammenfassung, Sidechain, Datei weg), bleibt der letzte bekannte Stand, bis der nächste Abgleich entscheidet.
- [x] Paritätstest: Nach einer Folge von Ereignissen (neu, geändert, umbenannt, archiviert, gelöscht) ist die inkrementell gepflegte Liste gleich einer frischen `listSessions()` (über die Naht `SessionStore` in `adapters/claude-data/index.ts`).
- [x] Messung vorher und nachher mit `timeOperation('sdk.listSessions')` und einer neuen Messung für `getSessionInfo`; Ergebnis hier unter Comments.
- [ ] `npm run check` und `npm run test:e2e` grün.

## Entscheidungen

- Nicht `listSessions({ dir })` je Umgebung: Das liefert nur den Projektordner samt Git-Worktrees, nicht Unterordner, die Minimap heute über `isInside` mitzählt.
- Die volle Liste bleibt als Abgleich: Sie fängt verpasste Ereignisse des Wächters auf, und die Startseite braucht Sessions aller Projekte.

## Comments

- Herkunft: Empfehlung E2 in [`research/agent-sdk-integration.md`](../research/agent-sdk-integration.md).
- Gemessen am 8.12.2026 unter Windows mit Agent SDK 0.3.332 und 293 Sessions: `listSessions()` ca. 560 ms, `listSessions({ dir })` ca. 300 ms, `getSessionInfo(id, { dir })` ca. 4 ms, ohne `dir` ca. 15 ms. Heute läuft die volle Liste unter Windows bei aktiven Sessions bis zu alle 2,5 s (`sessionListReuseMs` in `src/main/sessions/index.ts`).
- Gleichwertigkeit geprüft: Für alle 293 Sessions liefert `getSessionInfo(id, { dir: cwd })` dieselben Felder (`archived`, `createdAt`, `customTitle`, `cwd`, `fileSize`, `firstPrompt`, `gitBranch`, `lastModified`, `sessionId`, `summary`, `tag`) und bei 289 dieselben Werte. Die 4 übrigen liefen und änderten sich während der Messung (`lastModified`, `fileSize`, einmal der Titel). Keine fehlte.

- 2026-12-12, Einzelabfragen in `38a239e8` und `c619984e`, nach Review ergänzt in `928329e6`, `313b5aa2`, `c51393f8` und `43731936`. Der Wächter meldet die Session-ID. Bis zu acht Einzelabfragen laufen gleichzeitig. Ein vollständiger Abgleich nach 45 Sekunden fängt übersehene Änderungen auf. Löschen, unklare IDs und ausdrückliche Aktualisierungen führen zum vollständigen Abgleich. Der Zugriff auf den Verlauf prüft die konkrete Datei vor und nach dem Lesen. Fehlt im SDK der Arbeitsordner, bleibt ein früherer Ordner nach einem Dateiaustausch unberücksichtigt. Windows, Agent SDK 0.3.332, 293 synthetische Sessions in 20 Projekten, ein Warmlauf und elf abwechselnde Läufe. Median `sdk.listSessions` 317,03 ms und `sdk.getSessionInfo` ohne Verzeichnis 23,90 ms. Die Messung umfasst nur die SDK-Abfrage. Zugangsprüfung und Dateiabgleich kommen hinzu.

- 2026-12-12, `npm run check` auf `8c9ba442` mit vier Vitest-Workern bestanden. 719 Dateien, 8.469 Tests bestanden, 34 übersprungen. Build, Einstiegsbudget und Qualität grün. `npm run quality:change -- --base 324d9e2c` ohne neuen Befund. Zuvor scheiterte die Gesamtprüfung an `1 boundary violation` (`sdk-listing.test.ts → session-inventory.ts`, getrennt in `674acb90`), danach an `Unused exports (1): defaultTimeout` (behoben in `8c9ba442`). Der Schnelllauf unter Last meldete `2 failed | 5116 passed` und `Timeout waiting for worker to respond`. Im vollständigen Lauf bestanden diese Tests.

- 2026-12-12, Nach `36f6d446` war `quality:change` gegen `324d9e2c` grün. `npm run check` mit vier Vitest-Workern unter hoher Last meldete `6 failed | 713 passed` und `7 failed | 8463 passed | 34 skipped`. Zwei ESLint-Proben überschritten 30 s, vier Fälle in Setup und Workflow 5 s. Der Explorer-Wächter meldete `expected … to have a length of 3 but got 2`. Wiederholung der betroffenen Dateien mit einem Worker 82/83, nur der Lauf über das gesamte Ticketverzeichnis überschritt erneut 5 s. Protokolle `artifacts/next/check4.log` und `retry4.log`.

- 2026-12-12, Vollständiger Fake-Lauf auf `36f6d446` mit neuem Build 206/212. `exit 3` bestanden, kein IPC-Vertragsfehler mehr. Zwei Fälle zum frühen Attach-Ende, Trace-Export, Rechtsklick, Popup-Teilung und Inbox-Neustart fehlgeschlagen. Dieselben sechs Fälle gezielt auf `324d9e2c` (3/6) und auf `36f6d446` (4/6) wiederholt. Beide Attach-Fälle und der Inbox-Neustart mit 45 s Frist scheiterten auch auf der Basis. Auf diesem Zweig blieben das erste Attach-Szenario und der Inbox-Neustart rot. Die Fixture schreibt den Fehlertext vor dem Exit mit Code 2. Nach 150 ms Ruhe zählt er bereits als erstes Bild. Bei späterem Prozessende erscheint der Hinweis deshalb am laufenden Terminal statt am Startschritt. Keine Frist oder Erwartung gelockert. Siehe `artifacts/next/all-e2e.log`, `retest-324d9e2c.log` und `retest-current.log`.

- 2026-12-12, Letzter Gesamtversuch auf `36f6d446` mit zwei Workern unter anhaltender CPU-Volllast. `6 failed | 707 passed`, `12 failed | 8409 passed | 34 skipped`, sechs weitere Dateien ohne gestarteten Worker. Die Fehler betrafen Dialog und Workspace-Umschalter, Shell-Lint, Tracker, Setup und Inbox-Prozessabbrüche. Alle 16 betroffenen Dateien aus den beiden letzten Gesamtversuchen einschließlich der sechs fehlenden Worker bestanden danach mit einem Worker (179/179, unveränderte Fristen). Das ist kein grüner Gesamtlauf. `quality:change` Exit 0, wegen fehlender Coverage mit geschätztem CRAP. Protokolle `artifacts/next/check5.log`, `units.log`, `audit5.log`.
