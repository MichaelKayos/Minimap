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
- [ ] `fallow dupes` meldet für die genannten Dateien nichts.
- [ ] Kein Import von `node:util` in `new-session.ts` und `stop.ts`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.7.
