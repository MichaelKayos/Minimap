# 04: Node-Version festlegen (Arbeitspaket 0.2)

**Früher:** `technik/07`, davor `architektur/03`

**What to build:** Die Node-Version steht in `engines` in `package.json` und in `.nvmrc`. Heute ist sie nirgends festgelegt, `npm ci` scheitert mit Node 22 an der Lock-Datei ohne klaren Hinweis (siehe „Geprüfter Ist-Zustand“ im [Review](../../../docs/review/review.md)). Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.2.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] `engines` in `package.json` und `.nvmrc` nennen dieselbe Node-Version (24)
- [x] `npm ci` mit falscher Version bricht mit klarer Meldung ab

## Comments
- **Umgesetzt (3. Dezember 2026).** `engines.node` ist `>=24 <25`, `.nvmrc` sagt `24`. Neue `.npmrc` mit `engine-strict=true`: ohne sie warnt npm bei falscher Version nur (`EBADENGINE`) und läuft weiter. Die Lock-Datei trägt `engines` mit. Beide Workflows lesen die Version jetzt über `node-version-file: .nvmrc`, damit sie nur an zwei Stellen steht.
- **Geprüft:** In einer Kopie von `package.json`, Lock-Datei und `.npmrc` lief `npm ci --ignore-scripts --dry-run` mit Node 24.20.0 durch. Mit der Anforderung `>=22 <23` brach es ab mit `npm error code EBADENGINE` und `Required: {"node":">=22 <23"} Actual: {"node":"v24.20.0",…}`. Mit einem echten Node 22 nicht geprüft, das ist dieselbe Prüfung andersherum.
- `npm run typecheck` grün. `npm test`: 332 bestanden, 11 übersprungen; `file-list.test.ts` scheitert hier wie zuvor an `EPERM: symlink` (Windows ohne Symlink-Recht), unabhängig von dieser Änderung.
- **Nachtrag (8. Dezember 2026): auch Node 26.** `engines.node` ist jetzt `^24 || ^26` (auch in der Lock-Datei), `.nvmrc` bleibt `24` und gilt für CI; `checks.yml` hat einen zusätzlichen Lauf unter macOS mit Node 26. Geprüft unter Linux mit Node 26.14.0: `npm ci`, `npm run check` (364 Testdateien, 3653 bestanden, 15 übersprungen) und `npm run build` grün; `npm run test:e2e` grün (fake 98, real 3, sprache 1, englisch 1). README (de/en) und `docs/electron-testing.md` nennen beide Versionen. Die App selbst läuft mit dem Node aus Electron; die Systemversion betrifft nur Installation, Build, Tests und Skripte.
