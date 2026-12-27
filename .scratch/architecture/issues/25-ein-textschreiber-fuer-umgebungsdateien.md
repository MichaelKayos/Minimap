---
stage: verify
---
# 25: Ein Textschreiber für Umgebungsdateien

**Früher:** `technik/57`

**What to build:** Ein Port `src/main/ports/environment-files.ts` mit einem Adapter schreibt Textdateien der Umgebung auf genau eine Weise: Temp-Datei, Umbenennen, eine Wiederholregel, mit der Bedingung „unverändert“, „fehlt“ oder „egal“. Er ersetzt fünf Stellen mit Temp-Datei und Umbenennen und behebt ein verlorenes Update.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D5. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Port, erster Teil: `writeText(target, text, expect: { sha256: string } | 'absent' | 'any'): Promise<'saved' | 'changed' | 'exists'>`, `createExclusive(target, data: string | Uint8Array): Promise<'created' | 'exists'>`, `makeFolder(target): Promise<'created' | 'exists'>`, `writing(): { busy: boolean; stamp: number }`.
- Adapter `src/main/adapters/node-files/text-files.ts`. Eine Wiederholregel: bei EPERM, EBUSY und EACCES etwa zehnmal im Abstand von 20 ms, asynchron.
- Der Port übernimmt `explorer/write-guard.ts`.
- Ersetzt: `workflow/write.ts:261-280` (Kopie in `writeTicket`), `replaceChecked` (`write.ts:613-631`, genutzt von `write.ts:601`, `repo-config.ts:117`, `templates.ts:157`), `explorer/canvas-file.ts:83-92,184-198`, `setup/setup.ts:244-258`; die sieben `wx`-Anlagen (`write.ts:400,403,559,598`, `setup.ts:232`, `templates.ts:126`, `repo-config.ts:88`) gehen über `createExclusive`.
- **Fehler behoben:** `writeSunsetSpec` (`write.ts:693-706`) ersetzt `spec.md` heute ohne Bedingung nach dem Lesen. Es schreibt künftig mit `expect: { sha256 }`; eine gleichzeitige Änderung führt zu `changed` und läuft in die vorhandene Wiederholung.
- Nicht Teil: das Speichern des Editors an Ort und Stelle (`explorer/save.ts:91-150`) und `json-file.ts` (Ticket 39).

## Dateien

- `src/main/ports/environment-files.ts`, `src/main/adapters/node-files/text-files.ts` (+ Test)
- `src/main/workflow/write.ts`, `repo-config.ts`, `templates.ts`
- `src/main/explorer/canvas-file.ts`, `write-guard.ts`
- `src/main/setup/setup.ts`
- `eslint.config.js` (Regel)

## Risiken

- Überschneidung mit `testarchitektur/63` (needs-triage) und `testarchitektur/27` (CRAP-Tests zu `write.ts`).
- Die Lint-Grenze „Adapter importieren nur Ports und shared“ gilt auch für den neuen Adapter.

## Abnahmekriterien

- [x] Adaptertests in einem Temp-Ordner: `absent`, `any`, passender Hash, anderer Hash, und ein Wettlauf, bei dem die Datei zwischen Lesen und Umbenennen geändert wird.
- [x] Test für `writeSunsetSpec`: Eine Änderung an `spec.md` zwischen Lesen und Schreiben geht nicht mehr verloren.
- [x] Eine ESLint-Regel verbietet unter `src/main/workflow/**` und `src/main/setup/**` die schreibenden Funktionen aus `node:fs` und `node:fs/promises` (`rename`, `writeFile`, `rm`), mit Test in `tests/lint/`.
- [x] Es gibt genau eine Stelle mit Temp-Datei und Umbenennen für Umgebungsdateien.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, Umsetzung: Port `src/main/ports/environment-files.ts`, Adapter `src/main/adapters/node-files/text-files.ts` (Objekt `environmentFiles`, von `workflow/*`, `setup/setup.ts` und `explorer/canvas-file.ts` direkt importiert wie andere Adapter aus `src/main`). `npm run check` grün (380 Testdateien, 3836 Tests; fallow nur berichtend). E2E nicht gelaufen.
- Abweichung: Der Port hat zusätzlich `remove(target): 'removed' | 'missing'`. Die ESLint-Regel verbietet `rm` unter `workflow/**`, und `deleteTemplate` sowie das Zurücknehmen von Bildern eines neuen Tickets löschen. Folge: Verschwindet eine Vorlage zwischen Prüfen und Löschen, heißt das jetzt `missing` statt `failed` (ENOENT).
- `explorer/write-guard.ts` ist weg; der Zähler steht im Adapter. `writing()` liest ihn (Vorschau-Wächter). Das Speichern des Editors an Ort und Stelle (`explorer/save.ts`, nicht Teil) meldet sich weiter selbst über das exportierte `writes` des Adapters. Jeder Aufruf des Ports markiert nur sich selbst; vorher umspannte die Markierung bei `createFeature`, `writeTemplate` und `writeRepoConfig` den ganzen Ablauf. Das Speichern einer Canvas markiert jetzt auch.
- Eine Wiederholregel: EPERM, EBUSY, EACCES, zehn Versuche, 20 ms Abstand, asynchron. Vorher Board, Canvas und Einrichtung: ein zweiter Versuch nach 50 ms, nur EPERM/EBUSY. Canvas meldet `locked` weiter nur für EPERM/EBUSY.
- Der Vergleich `{ sha256 }` hasht die Bytes der Datei (geöffnet mit `O_NOFOLLOW`, nur normale Dateien). Für Text, den `readText`/`readTarget` lesen (UTF-8, BOM bleibt im Text), ist das dasselbe wie `sha256OfText`. Bei Vorlagen im Repository prüft das erneute Lesen vor dem Ersetzen nicht mehr über `resolveEntry`, ob der Pfad in der Umgebung liegt; das prüft `allowed` vorher wie bisher.
- Canvas: Eine gelöschte Datei mit `create` entsteht jetzt mit `'absent'` (vorher Ersetzen ohne Bedingung); eine neue Datei (`isNew`) weiter mit `'any'`. Der gemeldete Stand bei `changed` wird nach der Prüfung gelesen, nicht derselbe Lesevorgang.
- `writeSunsetSpec`: liest und schreibt bis zu `SUNSET_TRIES` (3) Mal mit `expect: { sha256 }` bzw. `createExclusive`; danach `failed` mit dem Pfad von `spec.md` als Meldung, wie `rewrite` bei Tickets. Kein neuer Ergebnistyp, keine neue Oberfläche.
- `writeFeatureFiles`: Gibt es `spec.md` ohne `complete` schon (nur bei einem Wettlauf), lautet die Meldung jetzt `EEXIST: <Pfad>` statt der Node-Meldung.
- ESLint-Regel (Block in `eslint.config.js`, Test in `tests/lint/grenzen.test.ts`): verbietet `rename`, `writeFile`, `rm` und ihre `Sync`-Formen aus `node:fs`, `node:fs/promises`, `fs`, `fs/promises`; Tests ausgenommen. `mkdir` mit `recursive` bleibt direkt (`ensureRoot`, Vorlagen, `repo-config`, Einrichtung); Lesen und `mkdir` gehören zu 37.
- Zeilennummern im Entwurf waren leicht verschoben (z. B. `replaceChecked` 611-631); der Entwurf passte.
- Für E2E zu beobachten (nicht gelaufen): Speichern im Editor, Ticket-Änderungen und Anlegen auf dem Board (mit Screenshot), Feature anlegen/bearbeiten/einstellen/wiederbeleben, Speichern einer Canvas, Projekt einrichten, Vorlagen und `.minimap/workflow.json` speichern.
