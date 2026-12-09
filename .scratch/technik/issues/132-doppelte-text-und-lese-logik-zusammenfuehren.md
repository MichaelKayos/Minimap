# 132: Doppelte Text- und Lese-Logik zusammenführen

**What to build:** Nach `77` gibt es `src/shared/text-shape.ts`, aber Zeilenenden, das Dekodieren mit NUL-Prüfung, Frontmatter und Hashen stehen weiter mehrfach im Code.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.7. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Zeilenenden: `shared/canvas/parse.ts:57` und `serialize.ts:39`; `replace(/\r\n?/g, '\n')` in `shared/workflow/markdown.ts:581`, `shared/workflow/templates.ts:215`, `renderer/…/workflow/template-form.ts:94`, `edit-model.ts:11`.
- UTF-8 dekodieren und auf NUL prüfen, dreimal: `adapters/node-files/read.ts:56`, `explorer/canvas-file.ts:25`, `explorer/preview.ts:41`.
- `readStart` gegen `readUpTo`; der Zustandsschlüssel in `preview-watch.ts:31` (Nanosekunden) gegen `versionOf` in `read.ts:76` (Millisekunden).
- Frontmatter: `shared/workflow/markdown.ts:24` gegen `renderer/src/preview/frontmatter.ts:25`.
- Hashen in zwei Modulen des Hauptprozesses; `text-shape` nennt nur die Typen.
- Rest von `56`: `node:util` in `src/main/new-session.ts:5,103` und `src/main/stop.ts:7,140` durch `src/shared/vt-control.ts` ersetzen.

## Abnahmekriterien

- [ ] Je Thema eine Funktion; die genannten Stellen rufen sie.
- [x] `fallow dupes` meldet für die genannten Dateien nichts.
- [x] Kein Import von `node:util` in `new-session.ts` und `stop.ts`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.7.
- 2026-12-09, umgesetzt (technik/132). `npm run check` Exit 0 (467 Testdateien grün), `npm run quality:change -- --base feature/fundament`: keine Befunde in 19 Dateien (Duplikate 0).
  - Zeilenenden: überall `toLf` aus `shared/text-shape` (`markdown.ts`, `templates.ts` über neues `cleanPrompt`, `template-form.ts`, `edit-model.ts`; `normalizeLineEndings` entfällt, der Test nimmt `toLf`); `crlfIfAny` und `withEol` (neu, exportiert) in `canvas/parse.ts`, `canvas/serialize.ts` und `markdownShape`.
  - Dekodieren: `decodeText(bytes, partial)` in `shared/text-shape` statt `read.ts` und `explorer/preview.ts` (die Vorschau entfernt die Marke danach mit `stripBom`, Verhalten gleich). `canvas-file.ts` dekodiert seit technik/71 nicht mehr selbst.
  - Frontmatter: `shared/frontmatter.ts` (`splitHead`), genutzt von `workflow/markdown.ts` (`splitMarkdown`) und `renderer/preview/frontmatter.ts`. `splitMarkdown` erkennt damit auch BOM und CRLF; seine Aufrufer übergeben ohnehin normalisierten Text.
  - `node:util` in `new-session.ts` und `stop.ts` durch `shared/vt-control` ersetzt.
  - Das erste Kriterium bleibt offen, nur beim Hashen: `src/main/hash.ts` (`sha1OfBytes`, `sha256OfText`) bedient Vorschau, Speichern und Einrichtung; die Datei-Adapter rechnen weiter in `adapters/node-files/write.ts` (`sha256OfText`, `sha256OfBytes`), weil Adapter nur `ports` und `shared` importieren dürfen und diese kein `node:crypto` (eslint `boundaries`). Eine gemeinsame Stelle bräuchte einen Hash-Port oder ein Rechnen in `shared` (ohne Node), das ist mehr als dieses Ticket. Die dritte Kopie in `setup.ts` und das `createHash` in `write.ts` (`sha256Of`) sind weg.
  - Der Entwurf stimmt nicht mehr: `readStart`, `versionOf` und der Zustandsschlüssel in `preview-watch.ts` (`EntryStat.stamp`) gibt es in der genannten Form nicht mehr; dazu nichts getan. Nanosekunden (`stamp`) gegen den Hash als `version` sind zudem verschiedene Dinge.
  - Nicht geprüft: E2E und die gestartete App (nicht verlangt).
