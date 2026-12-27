---
stage: verify
---

# 73: Doppelte Text- und Lese-Logik zusammenführen

**Früher:** `technik/132`

**What to build:** Nach `43` gibt es `src/shared/text-shape.ts`, aber Zeilenenden, das Dekodieren mit NUL-Prüfung, Frontmatter und Hashen stehen weiter mehrfach im Code.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.7. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Zeilenenden: `shared/canvas/parse.ts:57` und `serialize.ts:39`; `replace(/\r\n?/g, '\n')` in `shared/workflow/markdown.ts:581`, `shared/workflow/templates.ts:215`, `renderer/…/workflow/template-form.ts:94`, `edit-model.ts:11`.
- UTF-8 dekodieren und auf NUL prüfen, dreimal: `adapters/node-files/read.ts:56`, `explorer/canvas-file.ts:25`, `explorer/preview.ts:41`.
- `readStart` gegen `readUpTo`; der Zustandsschlüssel in `preview-watch.ts:31` (Nanosekunden) gegen `versionOf` in `read.ts:76` (Millisekunden).
- Frontmatter: `shared/workflow/markdown.ts:24` gegen `renderer/src/preview/frontmatter.ts:25`.
- Hashen in zwei Modulen des Hauptprozesses; `text-shape` nennt nur die Typen.
- Rest von `24`: `node:util` in `src/main/new-session.ts:5,103` und `src/main/stop.ts:7,140` durch `src/shared/vt-control.ts` ersetzen.

## Abnahmekriterien

- [x] Je Thema eine Funktion; die genannten Stellen rufen sie.
- [x] `fallow dupes` meldet für die genannten Dateien nichts.
- [x] Kein Import von `node:util` in `new-session.ts` und `stop.ts`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.7.
- 2026-12-09, umgesetzt (73). `npm run check` Exit 0 (467 Testdateien grün), `npm run quality:change -- --base feature/fundament`: keine Befunde in 19 Dateien (Duplikate 0).
  - Zeilenenden: überall `toLf` aus `shared/text-shape` (`markdown.ts`, `templates.ts` über neues `cleanPrompt`, `template-form.ts`, `edit-model.ts`; `normalizeLineEndings` entfällt, der Test nimmt `toLf`); `crlfIfAny` und `withEol` (neu, exportiert) in `canvas/parse.ts`, `canvas/serialize.ts` und `markdownShape`.
  - Dekodieren: `decodeText(bytes, partial)` in `shared/text-shape` statt `read.ts` und `explorer/preview.ts` (die Vorschau entfernt die Marke danach mit `stripBom`, Verhalten gleich). `canvas-file.ts` dekodiert seit 37 nicht mehr selbst.
  - Frontmatter: `shared/frontmatter.ts` (`splitHead`), genutzt von `workflow/markdown.ts` (`splitMarkdown`) und `renderer/preview/frontmatter.ts`. `splitMarkdown` erkennt damit auch BOM und CRLF; seine Aufrufer übergeben ohnehin normalisierten Text.
  - `node:util` in `new-session.ts` und `stop.ts` durch `shared/vt-control` ersetzt.
  - Das erste Kriterium bleibt offen, nur beim Hashen: `src/main/hash.ts` (`sha1OfBytes`, `sha256OfText`) bedient Vorschau, Speichern und Einrichtung; die Datei-Adapter rechnen weiter in `adapters/node-files/write.ts` (`sha256OfText`, `sha256OfBytes`), weil Adapter nur `ports` und `shared` importieren dürfen und diese kein `node:crypto` (eslint `boundaries`). Eine gemeinsame Stelle bräuchte einen Hash-Port oder ein Rechnen in `shared` (ohne Node), das ist mehr als dieses Ticket. Die dritte Kopie in `setup.ts` und das `createHash` in `write.ts` (`sha256Of`) sind weg.
  - Der Entwurf stimmt nicht mehr: `readStart`, `versionOf` und der Zustandsschlüssel in `preview-watch.ts` (`EntryStat.stamp`) gibt es in der genannten Form nicht mehr; dazu nichts getan. Nanosekunden (`stamp`) gegen den Hash als `version` sind zudem verschiedene Dinge.
  - Nicht geprüft: E2E und die gestartete App (nicht verlangt).
- 2026-12-09, Review: zurück in den Bau. Geprüft an 4ebcace3. Kriterien 2–4 halten: `fallow dupes` meldet keine der genannten Dateien; `new-session.ts` und `stop.ts` importieren `stripVTControlCharacters` aus `shared/vt-control`; `npm run check:full` der Welle an 4ebcace3 Exit 0 (467 Testdateien, 5226 Tests); gezielt `npx vitest run` über preview, text-shape, canvas, workflow, explorer, setup, node-files: 48 Dateien, 922 Tests grün. Zeilenenden, Dekodieren (`decodeText`, Verhalten der Vorschau mit `stripBom` gleich) und Frontmatter (`splitHead`; alle Aufrufer von `splitMarkdown` übergeben normalisierten Text) stehen je an einer Stelle. Keine neuen Unterdrückungen, kein Test geschwächt (der `normalizeLineEndings`-Test prüft jetzt `toLf`).
  - Offen bleibt Kriterium 1 beim Hashen: `sha256OfText` steht wörtlich zweimal (`src/main/hash.ts:14` und `src/main/adapters/node-files/write.ts:70`), `createHash` in zwei Modulen wie vorher. Das Kriterium ist innerhalb der Grenzregeln erfüllbar, das Ticket ist hier nicht falsch: Adapter dürfen andere Adapter importieren (`node-files` importiert schon `../platform`), der übrige Hauptprozess kennt Adapter nur als Typ und bekommt Werte vom Zusammenbau (`src/main/app`). Vorschlag: die drei Funktionen (`sha1OfBytes`, `sha256OfText`, `sha256OfBytes`) in einen eigenen Adapter (etwa `src/main/adapters/node-hash/`) legen, `node-files/write.ts` importiert von dort, Vorschau, Speichern und Einrichtung bekommen sie über ihre Abhängigkeiten bzw. `SetupContext` aus `src/main/app` gereicht; die Typen `Sha1OfBytes`/`Sha256OfText` in `shared/text-shape` sind dafür schon der Vertrag. `src/main/hash.ts` entfällt dann. Hält man das für zu groß, entscheidet ein Mensch, das Kriterium für das Hashen zu ändern; offen liegen lassen reicht nicht.
  - Kleinigkeiten: In `src/shared/workflow/templates.ts:201-208` steht `cleanPrompt` zwischen dem Doc-Kommentar von `serializeTemplate` und der Funktion; der Kommentar gehört jetzt zu keiner Funktion. `src/renderer/src/preview/edit-model.ts:10-11`: zwei Leerzeilen, wo `normalizeLineEndings` stand. `src/renderer/src/start-steps.ts:260,288` nutzt weiter `replace(/\r\n?/g, '\n')` (nicht genannt, könnte `toLf` nehmen).

Review-Nachbesserung (Claude): Die Kennzeichen (`sha1OfBytes`, `sha256OfText`, `sha256OfBytes`) stehen jetzt nur in `src/main/adapters/node-hash/index.ts` (`grep -rn createHash src` trifft nur dieses Modul); `src/main/hash.ts` ist weg. `node-files` importiert sie von dort. Vorschau, Speichern und Einrichtung bekommen sie über den Port `EnvironmentFiles.hash`, den `node-files/text-files.ts` füllt; `compose.ts` bleibt unberührt, die Grenzen in eslint.config.js und .fallowrc.jsonc sind nicht gelockert. Test: `tests/unit/main/adapters/node-hash/node-hash.test.ts`, der Fake `memory-files` trägt `hash`. Außerdem: Doc-Kommentar von `serializeTemplate` wieder an der Funktion, doppelte Leerzeile in `edit-model.ts` entfernt. `VITEST_MAX_WORKERS=1 npm run check` Exit 0, `quality:change -- --base feature/fundament` ohne neue Befunde.
- 2026-12-09, Review: resolved. Geprüft an 909ba680. Kriterium 1 hält jetzt auch beim Hashen: `createHash` steht in `src` nur in `src/main/adapters/node-hash/index.ts`, `src/main/hash.ts` ist weg, `node-files` (`entries.ts`, `write.ts`, `text-files.ts`) importiert von dort, Vorschau, Speichern und Einrichtung rufen `files.hash.*`. Das Hashen am Port `EnvironmentFiles` ist vertretbar: Der Port importiert nur Typen aus `shared/text-shape` (erlaubt in eslint `boundaries` und `.fallowrc.jsonc`), keine Grenze ist gelockert, keine neue Unterdrückung; die Kennzeichen sind Kennzeichen von Dateiständen bzw. von Text in `setup.json`, ein eigener Port für reines Rechnen wäre nach ADR 0015 (Port nur an echter Grenze) eher schlechter. `tsc`/`vue-tsc` (`npm run typecheck`) Exit 0, `eslint` über die geänderten Ordner Exit 0, `npx vitest run` über adapters, explorer, setup, shared/workflow, renderer/preview: 67 Dateien, 1114 Tests grün; `fallow dupes` meldet keine der Dateien. Doc-Kommentar von `serializeTemplate` und Leerzeile in `edit-model.ts` behoben.
  - Kleinigkeiten, nicht blockierend: `src/main/ports/environment-files.ts:36-38` hat nach dem neuen Import zwei Leerzeilen; der Fake `tests/fakes/memory-files.ts` rechnet `hash` mit eigenem `createHash`, statt `sha256OfText` aus `tests/sha256.ts` bzw. `adapters/node-hash` zu nehmen.
