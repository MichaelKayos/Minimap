# 71: Auflösen und Lesen über den Datei-Port

**What to build:** Die sieben Varianten von „Pfad auflösen und prüfen, dass er in der Umgebung liegt“ und das Lesen von Dateien ziehen hinter `ports/environment-files.ts`. Workflow und Einrichtung importieren danach nichts mehr aus `explorer/*` und kein `node:fs`.

**Type:** task

**Blocked by:** 54, 57

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D5. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Port, zweiter Teil: `resolveEntry(env, relative)`, `resolveNew(env, relative)`, `checkReference(env, relative)` (tiefster vorhandener Teil liegt innen, der Rest darf fehlen), `readText(target, maxBytes)`, `readBytes(target, maxBytes)`, `readDir(folder)`, `stat(target)` mit einer undurchsichtigen `version`. Signaturen wie im Review, Abschnitt D.
- Adapter `src/main/adapters/node-files/resolve.ts`. Er vereint `entries.resolveEntry` (:71-87), `save.whereToWrite` (:40-66), `newEntry` in `canvas-file.ts` (:103-123), `write.checkReference` (:94-110), `read.resolveRoot` (:50-72), `folders.resolveFolder` (:62-75) und `delete.isEnvironment` (:76).
- In zwei Schritten mit je eigenem Commit: erst auflösen, dann lesen.
- Das Speichern des Editors an Ort und Stelle (`save.ts:91-150`) bleibt ein eigener Weg.

## Dateien

- `src/main/explorer/entries.ts`, `save.ts`, `canvas-file.ts`, `preview.ts`, `delete.ts`
- `src/main/workflow/read.ts`, `write.ts`, `images.ts`, `repo-config.ts`, `templates.ts`
- `src/main/setup/setup.ts`, `src/main/folders.ts`
- `eslint.config.js`

## Risiken

- Überschneidung mit `codebase-quality/44` und `46` (Tests für Explorer und Workflow).
- Nur das letzte Pfadglied wird mit `O_NOFOLLOW` geöffnet; ein nach der Prüfung ausgetauschter Elternordner bleibt eine bekannte Grenze und wird hier nicht behoben.

## Abnahmekriterien

- [ ] Eine JSON-Fixture beschreibt einen Baum mit Links (auch nach außen) und Fälle „Eintrag → erwartetes Ergebnis“; der Test legt den Baum in einem Temp-Ordner an.
- [ ] `src/main/workflow/**` und `src/main/setup/**` importieren nichts aus `src/main/explorer/**`.
- [ ] ESLint verbietet `node:fs` und `node:fs/promises` unter `src/main/workflow/**` und `src/main/setup/**`, mit Test.
- [ ] `npm run check` grün.

## Comments
