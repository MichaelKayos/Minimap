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

- [ ] Tests für `judgeHealth`: ohne Coverage mit `CI` Exit 1, ohne `CI` Exit 0; die übrigen Fälle unverändert.
- [ ] Ein Lauf von `npm run quality` mit `CI=true` ohne `coverage/coverage-final.json` endet mit Exit 1 (im Ticket belegt).

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
