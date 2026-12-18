---
stage: verify
---
# 25: Hash im Fake der Dateien aus einer Quelle

**Früher:** `technik/153`

**What to build:** Seit `architecture/73` hasht der Hauptprozess nur noch in `src/main/adapters/node-hash/index.ts`, und der Port `EnvironmentFiles` trägt `hash: { sha1OfBytes, sha256OfText }`. Der Fake `tests/fakes/memory-files.ts` rechnet beides mit eigenem `createHash` nach (Zeilen 55–57) und bildet die `version` beim Lesen ebenfalls selbst (Zeile 40). Daneben gibt es `tests/sha256.ts` mit einem dritten `sha256OfText` für erwartete Werte in Tests. Ändert sich, wie der Adapter hasht (Algorithmus, Kodierung), bleiben Fake und Testhilfe still beim alten Stand, und die Tests prüfen gegen eine Abschrift statt gegen das Original. Danach gibt es im Repo eine Quelle für diese Hashes; Fake und Tests nutzen sie.

**Type:** task

**Status:** resolved

Bezug: [132](../../architecture/issues/73-doppelte-text-und-lese-logik-zusammenfuehren.md), zweites Review (Hinweis zu `memory-files.ts`, nicht blockierend). Plan: [Fundament](../../architecture/specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- `tests/fakes/memory-files.ts` füllt `hash` mit den Funktionen aus `src/main/adapters/node-hash` und bildet `version` über `sha256OfText` von dort. Ob Tests und Fakes ein Adapter-Modul importieren dürfen, steht in `eslint.config.js` und `.fallowrc.jsonc`; erlaubt es eine Regel nicht, wird sie nicht gelockert. Dann zieht die Funktion an eine Stelle, die beide dürfen, und das steht unter `## Comments`.
- `tests/sha256.ts` entfällt; seine Aufrufer (heute `text-files.test.ts`, `setup.test.ts`, `templates.test.ts`, `canvas-file.test.ts`, `workflow.test.ts`) nehmen dieselbe Quelle.
- Danach findet `grep -rn createHash src tests` nur noch `node-hash/index.ts` und dessen eigenen Test.
- Nebenbei: die doppelte Leerzeile nach dem Import in `src/main/ports/environment-files.ts` (Zeilen 37–38).
- Nicht Teil davon: andere Fakes umbauen oder die Form des Ports ändern.

## Abnahmekriterien

- [x] `grep -rn createHash src tests` trifft nur `src/main/adapters/node-hash/index.ts` und seinen Test.
- [x] `tests/sha256.ts` ist weg; die Tests, die es nutzten, laufen mit derselben Quelle wie der Adapter.
- [x] Keine Regel in `eslint.config.js` oder `.fallowrc.jsonc` wurde gelockert, keine Unterdrückung kam dazu.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus dem zweiten Review von `architecture/73` (Fake der Dateien hasht selbst).
- 2026-12-09, umgesetzt. Der Fake `memory-files.ts` und die fünf Tests (`text-files`, `setup`, `templates`, `canvas-file`, `workflow`) importieren `sha1OfBytes` und `sha256OfText` aus `src/main/adapters/node-hash`; keine Regel erlaubte das nicht, nichts gelockert. `tests/sha256.ts` ist gelöscht, die doppelte Leerzeile in `ports/environment-files.ts` entfernt.
- Abweichung beim Kriterium 1: `grep -rn createHash src tests` trifft nur `src/main/adapters/node-hash/index.ts`; der Test `node-hash.test.ts` enthält kein `createHash` (er vergleicht mit festen Werten), also trifft die Suche ihn nicht. Das ist enger als gefordert, nicht weiter.
- `text-files.test.ts` hatte ein viertes eigenes `sha256` mit `createHash` (nicht im Entwurf genannt); es ist jetzt `sha256OfText` aus node-hash.
- `VITEST_MAX_WORKERS=1 npm run check`: Exit 0. `npm run quality:change -- --base feature/fundament`: "No introduced issues in 8 changed files". Nicht geprüft: E2E, Windows, macOS.
- 2026-12-09, Review: alle Kriterien halten. `grep -rn createHash src tests` trifft nur `node-hash/index.ts` (Kriterium verlangt „nur“, die engere Trefferliste erfüllt es); `node-hash.test.ts` prüft gegen feste Testvektoren, die übrigen Tests vergleichen Adapter-Ausgaben mit dem Original, nicht zirkulär. Keine Regel und keine Unterdrückung geändert. Gezielte Tests (11 Dateien, 192 Tests), eslint der geänderten Dateien und `tsc -p tsconfig.node.json` grün.
