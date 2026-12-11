---
stage: verify
---
# 91: Deckel ohne Coverage scheitert in der CI

**What to build:** Fehlt in der CI (`CI=true`) die Coverage für den Deckel von Komplexität und CRAP, endet `npm run quality` mit Fehler; lokal bleibt es ein Hinweis.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.6, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 8 im Gespräch nach Welle 5; [codebase-quality/62](62-entscheidung-komplexitaet-gegen-baseline.md) (Paket 4.12).

**Heute:** `judgeHealth` (`scripts/lib/health-ceiling.mjs:11-19`) gibt `status: 'unmeasured'` mit `exit: 0` zurück, wenn `summary.istanbul_matched` fehlt: Die Prüfung entfällt dann still, auch in der CI. `scripts/quality/quality.mjs:106-108` gibt den Exit-Code des Urteils weiter.

**Was:**
- Ist `CI` gesetzt (`CI=true`, wie in GitHub Actions), wird `unmeasured` zu einem Fehler (`exit: 1`) mit einer Meldung, die sagt, dass die Coverage fehlt und `npm test` vorher laufen muss.
- Ohne `CI` bleibt es wie heute ein Hinweis mit `exit: 0`.
- Ob das Urteil `CI` selbst liest oder als Argument bekommt, entscheidet das Paket; die Funktion bleibt rein testbar.

## Abnahmekriterien

- [x] Tests für `judgeHealth`: ohne Coverage mit `CI` Exit 1, ohne `CI` Exit 0; die übrigen Fälle unverändert.
- [x] Ein Lauf von `npm run quality` mit `CI=true` ohne `coverage/coverage-final.json` endet mit Exit 1 (im Ticket belegt).

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, umgesetzt (nicht abgehakt).
  - Änderung: `judgeHealth(report, max, ci = false)` liefert bei `unmeasured` mit `ci` `exit: 1`, sonst `exit: 0`; die reine Funktion bekommt die Umgebung als Parameter. `scripts/quality/quality.mjs` liest `CI` einmal (`env.CI === 'true' || '1'`; GitHub Actions setzt `CI=true`, das Repo hatte bisher keine eigene CI-Erkennung) und reicht es durch. Zusätzlich (Erweiterung, vom Auftrag genannt, nicht im Ticketentwurf): fehlt der `max-lines`-Bericht (`reports/eslint-max-lines.json`, codebase-quality/89), gilt dasselbe über die neue reine Funktion `judgeMissingMaxLinesReport(ci)` in `scripts/lib/max-lines-ceiling.mjs`.
  - Doku: `docs/architecture.md` und `.scratch/codebase-quality/spec.md` je ein Halbsatz.
  - Kriterium 1 (Tests): `tests/unit/scripts/health-ceiling.test.ts` (CI Exit 1, ohne CI Exit 0, gemessen unverändert) und `max-lines-ceiling.test.ts`; `npx vitest run --project node` auf beide Dateien: 12 Tests grün.
  - Kriterium 2 (Lauf): ohne `coverage/coverage-final.json` und ohne Lint-Bericht: `CI=true npm run quality` endet mit Exit 1 (Meldungen „in der CI als Fehler gewertet. Erst `npm test` ausführen.“ bzw. `npm run lint`); ohne `CI` endet es mit Exit 0.
  - Nicht geprüft: `npm run check` (Speicherregel), echter CI-Lauf.
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterien 1 und 2 wie oben belegt; in der CI liefen die Deckel mit gemessener Coverage (Ergebnisse 37, 34, 37, Deckel `MAX_HEALTH_FINDINGS` 39 → 37). Alle Kriterien abgehakt, in die Prüfspalte.
