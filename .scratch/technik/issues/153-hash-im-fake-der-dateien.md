---
stage: build
---
# 153: Hash im Fake der Dateien aus einer Quelle

**What to build:** Seit `132` hasht der Hauptprozess nur noch in `src/main/adapters/node-hash/index.ts`, und der Port `EnvironmentFiles` trägt `hash: { sha1OfBytes, sha256OfText }`. Der Fake `tests/fakes/memory-files.ts` rechnet beides mit eigenem `createHash` nach (Zeilen 55–57) und bildet die `version` beim Lesen ebenfalls selbst (Zeile 40). Daneben gibt es `tests/sha256.ts` mit einem dritten `sha256OfText` für erwartete Werte in Tests. Ändert sich, wie der Adapter hasht (Algorithmus, Kodierung), bleiben Fake und Testhilfe still beim alten Stand, und die Tests prüfen gegen eine Abschrift statt gegen das Original. Danach gibt es im Repo eine Quelle für diese Hashes; Fake und Tests nutzen sie.

**Type:** task

**Status:** ready-for-agent

Bezug: [132](132-doppelte-text-und-lese-logik-zusammenfuehren.md), zweites Review (Hinweis zu `memory-files.ts`, nicht blockierend). Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- `tests/fakes/memory-files.ts` füllt `hash` mit den Funktionen aus `src/main/adapters/node-hash` und bildet `version` über `sha256OfText` von dort. Ob Tests und Fakes ein Adapter-Modul importieren dürfen, steht in `eslint.config.js` und `.fallowrc.jsonc`; erlaubt es eine Regel nicht, wird sie nicht gelockert. Dann zieht die Funktion an eine Stelle, die beide dürfen, und das steht unter `## Comments`.
- `tests/sha256.ts` entfällt; seine Aufrufer (heute `text-files.test.ts`, `setup.test.ts`, `templates.test.ts`, `canvas-file.test.ts`, `workflow.test.ts`) nehmen dieselbe Quelle.
- Danach findet `grep -rn createHash src tests` nur noch `node-hash/index.ts` und dessen eigenen Test.
- Nebenbei: die doppelte Leerzeile nach dem Import in `src/main/ports/environment-files.ts` (Zeilen 37–38).
- Nicht Teil davon: andere Fakes umbauen oder die Form des Ports ändern.

## Abnahmekriterien

- [ ] `grep -rn createHash src tests` trifft nur `src/main/adapters/node-hash/index.ts` und seinen Test.
- [ ] `tests/sha256.ts` ist weg; die Tests, die es nutzten, laufen mit derselben Quelle wie der Adapter.
- [ ] Keine Regel in `eslint.config.js` oder `.fallowrc.jsonc` wurde gelockert, keine Unterdrückung kam dazu.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus dem zweiten Review von `132` (Fake der Dateien hasht selbst).
