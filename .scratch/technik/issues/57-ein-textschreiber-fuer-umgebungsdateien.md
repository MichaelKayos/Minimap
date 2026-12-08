# 57: Ein Textschreiber für Umgebungsdateien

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
- Nicht Teil: das Speichern des Editors an Ort und Stelle (`explorer/save.ts:91-150`) und `json-file.ts` (Ticket 73).

## Dateien

- `src/main/ports/environment-files.ts`, `src/main/adapters/node-files/text-files.ts` (+ Test)
- `src/main/workflow/write.ts`, `repo-config.ts`, `templates.ts`
- `src/main/explorer/canvas-file.ts`, `write-guard.ts`
- `src/main/setup/setup.ts`
- `eslint.config.js` (Regel)

## Risiken

- Überschneidung mit `workflow-board/22` (needs-triage) und `codebase-quality/19` (CRAP-Tests zu `write.ts`).
- Die Lint-Grenze „Adapter importieren nur Ports und shared“ gilt auch für den neuen Adapter.

## Abnahmekriterien

- [ ] Adaptertests in einem Temp-Ordner: `absent`, `any`, passender Hash, anderer Hash, und ein Wettlauf, bei dem die Datei zwischen Lesen und Umbenennen geändert wird.
- [ ] Test für `writeSunsetSpec`: Eine Änderung an `spec.md` zwischen Lesen und Schreiben geht nicht mehr verloren.
- [ ] Eine ESLint-Regel verbietet unter `src/main/workflow/**` und `src/main/setup/**` die schreibenden Funktionen aus `node:fs` und `node:fs/promises` (`rename`, `writeFile`, `rm`), mit Test in `tests/lint/`.
- [ ] Es gibt genau eine Stelle mit Temp-Datei und Umbenennen für Umgebungsdateien.
- [ ] `npm run check` grün.

## Comments
