---
stage: verify
---
# 15: `check:fast` nimmt einen Ref

**Früher:** `technik/190`

**What to build:** `npm run check:fast` nimmt einen optionalen Ref und gibt ihn an `vitest --changed <ref>` weiter; die Zeile in `CLAUDE.md` stimmt danach.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 6.13, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 20 im Gespräch nach Welle 5; Befund in [architecture/101](../../architecture/issues/101-marken-fuer-ids-und-pfade.md) (Comments: `npm run check:fast -- --changed feature/fundament` scheitert am doppelten `--changed`).

**Heute:** Das Skript `check:fast` in `package.json:32` ist `npm run typecheck && oxlint && vitest run --passWithNoTests --changed --project node --project dom --project ssr`. Argumente nach `--` hängt npm an das Ende, also an `vitest`; ein zweites `--changed <ref>` nimmt Vitest nicht an. `CLAUDE.md:36` (Commands) verspricht aber „`-- --changed <ref>` compares with a ref“.

**Was:**
- `check:fast` nimmt einen optionalen Ref, als Argument (`npm run check:fast -- <ref>`) oder als Umgebungsvariable; ohne Ref bleibt es bei den nicht committeten Änderungen. Unter Windows (cmd.exe) muss es ebenso gehen; reicht eine Zeile in `package.json` dafür nicht, ein kleines Skript unter `scripts/` wie `scripts/quality/quality.mjs`.
- Die Zeile in `CLAUDE.md` (Commands) nennt den richtigen Aufruf.

## Abnahmekriterien

- [x] `npm run check:fast -- <ref>` (oder die gewählte Form mit Umgebungsvariable) läuft die Tests, die sich gegen `<ref>` geändert haben, und scheitert nicht am Argument (Lauf gegen `feature/fundament` im Ticket belegt); ohne Ref wie bisher.
- [x] `CLAUDE.md` nennt den Aufruf mit Ref so, wie er funktioniert.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, umgesetzt (Paket 6.13). Änderung: `check:fast` ruft nach Typecheck und oxlint das Skript `scripts/quality/check-fast.mjs`; es nimmt `<ref>`, `--changed <ref>` oder `CHECK_FAST_REF` und startet `vitest run --passWithNoTests --changed [<ref>] --project node --project dom --project ssr` (ohne Shell, also auch unter cmd.exe). Die Auswertung ist die reine Funktion `changedArgs` in `scripts/lib/check-fast-args.mjs` (Typen `.d.mts`), Unit-Test `tests/unit/scripts/check-fast-args.test.ts` (5 Fälle, grün). `CLAUDE.md` (Commands) nennt den Aufruf.
  - Kriterium 1 (Stand: erfüllt laut Lauf, nicht abgehakt): von Hand `npm run check:fast -- feature/fundament` nach dem Commit: Typecheck, oxlint, Vitest laufen, Exit 0, keine Beanstandung des Arguments. Ohne Ref: `npm run check:fast` läuft wie bisher (`--changed`, hier ohne betroffene Tests).
  - Kriterium 2 (erfüllt): Zeile in `CLAUDE.md` aktualisiert.
  - Abweichung: `scripts/lib/health-ceiling.d.mts` und `max-lines-ceiling.d.mts` hatten seit quality/39 veraltete Typen (Parameter `ci`, Export `judgeMissingMaxLinesReport`), der Typecheck scheiterte darum schon vor dieser Änderung; beides ergänzt, sonst lief `check:fast` nicht durch.
  - Nicht geprüft: Lauf unter Windows/cmd.exe; `npm run check`; Zahl der max-lines-Warnungen unverändert (keine Datei über der Grenze angefasst).
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterien 1 und 2 wie oben belegt. Alle Kriterien abgehakt, in die Prüfspalte.
