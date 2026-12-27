# 57: Unit-Test „meldet höchstens 50 Dateien“ schwankt unter Last

**Früher:** `dateien/21`, davor `session-app/56`

**What to build:** Der Unit-Test `watchCanvasFiles > meldet höchstens 50 Dateien` scheiterte unter Last mit „expected [] to have a length of 1 but got +0“. Die erwartete Meldung kam nicht rechtzeitig.

**Type:** bug

**Status:** needs-triage

## Was passiert

Auf dem Stand vor `75722c1c` scheiterte der Unit-Test `watchCanvasFiles > meldet höchstens 50 Dateien` unter Last mit „expected [] to have a length of 1 but got +0“. Die erwartete Meldung kam nicht rechtzeitig.

## Was passieren sollte

Der Test prüft die Meldung unabhängig von der Auslastung des Dateisystems und der echten Uhrzeit.

## Schritte zum Nachstellen

1. Auf dem damaligen Stand unter Windows 11 `npm test` ausführen oder den Fall einzeln ausführen, während andere Tests laufen.
2. Der Fall scheiterte an `src/main/explorer/canvas-watch.test.ts:96`. Der heutige [Test](../../../tests/unit/main/explorer/canvas-watch.test.ts) liegt unter `tests/unit/main/explorer/`.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Der Fall läuft unter Windows zehnmal hintereinander grün, einzeln und im Gesamtlauf von `npm test`.

## Comments

- Gesehen am 6. und 7. Dezember 2026 unter Windows 11 auf `feature/ai-workflow-board` in jedem Gesamtlauf von `npm test`, einzeln in einem von drei Läufen. Der Wächter kam mit `cf1a793` („Canvas: Wächter, Vertrag und Route“); einen eigenen Feature-Ordner für die Canvas-Vorschau gibt es nicht, deshalb steht das Ticket hier beim Explorer.
- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): `75722c1c` verwendet für diesen Fall eine von Hand gesteuerte Uhr und Dateidaten im Speicher. Der Test prüft Meldungen und Abfragen für die ersten 50 von 60 Einträgen über mehrere Prüfabstände. Der einzelne Fall bestand hier einmal unter Windows, mit `--project node --maxWorkers 1`. Zehn Einzel- und zehn Gesamtläufe sind noch zu belegen.

- 2026-12-12, `npm run check` auf `8c9ba442` mit vier Vitest-Workern bestanden. 719 Dateien, 8.469 Tests bestanden, 34 übersprungen. Build, Einstiegsbudget und Qualität grün. `npm run quality:change -- --base 324d9e2c` ohne neuen Befund.
