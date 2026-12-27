---
stage: verify
---

# 34: Typprüfung über `src` hinaus; gemeinsame tsconfig-Basis

**Früher:** `codebase-quality/76`

**What to build:** Typbasierte Regeln auch für Tests, eine gemeinsame `tsconfig.base.json` mit strengeren Schaltern, Typprüfung für Skripte und E2E.

**Type:** task

**Blocked by:** 32

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 0.6. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7 und 8.1. **Was:** Die typbasierten Regeln (`no-floating-promises`, `no-misused-promises`, `switch-exhaustiveness-check`) gelten auch für `tests/**/*.ts`. Eine `tsconfig.base.json` hält die gemeinsamen Schalter; dazu `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly`. `scripts/**/*.mjs` und `tests/web/*.mjs` bekommen ein Projekt mit `checkJs`. Die E2E-Spezifikationen laufen `strict`.

## Abnahmekriterien

- [x] Befunde in Tests sind behoben; was bleibt, steht mit Zahl im Ticket und als Unterdrückung unter dem Deckel aus 0.3.
- [x] `npm run typecheck` umfasst vier Projekte; ein absichtlicher Typfehler in einem Skript und in einer E2E-Datei lässt ihn scheitern (Probe im Ticket).
- [x] Die drei Schalter sind in der Basis gesetzt.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
- 2026-12-09, umgesetzt (Commits 867301f7, b2d27aec, d651dc2c; Kriterien nicht abgehakt, Prüfung offen).
  - **Befunde in Tests vorher** (typbasierte Regeln auf `tests/**/*.ts`): `no-floating-promises` 17, `switch-exhaustiveness-check` 2, `no-misused-promises` 0; dazu 5 Dateien ohne Projekt (`tests/file-symlink.ts`, `tests/file-watcher/`, `tests/files/`, `tests/skipped-reporter.ts`), die jetzt in `tsconfig.node.json` stehen. Alle behoben (`await`, Fälle ausgeschrieben statt `default`), **0 Unterdrückungen**; der Deckel aus 0.3 (23 Dateien, 26 Unterdrückungen) bleibt unverändert. `tests/lint/ohne-typen.ts` schaltet die Typen auch unter `tests/` ab, `typbasiert.test.ts` prüft eine echte Testdatei.
  - **Basis:** `tsconfig.base.json` mit den gemeinsamen Schaltern plus `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly`; node, web, e2e und scripts erben. `verbatimModuleSyntax`: 0 Korrekturen nötig. `erasableSyntaxOnly`: 18 Fehler an 10 Dateien (Parameter-Properties), zu Feldern mit Zuweisung umgebaut.
  - **Skripte:** `tsconfig.scripts.json` (allowJs, checkJs) für `scripts/**/*.mjs` und `tests/web/*.mjs`. **E2E** erbt die Basis und läuft `strict`, aber mit `noImplicitAny: false` und `noPropertyAccessFromIndexSignature: false` (ebenso Skripte): sonst 806 Fehler in E2E (377 davon nur fehlende Parametertypen in Rückrufen) und 178 in Skripten, unverhältnismäßig für JSDoc. Ohne diese beiden Schalter waren es 133 (E2E) und 34 (Skripte) echte Befunde (`undefined`-Prüfungen, `unknown`-Fehler, `noUncheckedIndexedAccess`), alle behoben; `e2eRoot` aus dem Geschirr ersetzt 71 Zugriffe auf `process.env.MINIMAP_E2E_ROOT`. Offen, falls gewollt: `noImplicitAny` später für E2E nachziehen (rund 470 Stellen).
  - **Probe:** `npm run typecheck` mit absichtlichem Fehler (`/** @type {number} */ export const probe = "kein Zahl"`), danach entfernt:
    - in `tests/e2e/fake/01-erster-start.e2e.mjs`: `tests/e2e/fake/01-erster-start.e2e.mjs(55,14): error TS2322: Type 'string' is not assignable to type 'number'.`, Exit 2
    - in `scripts/lib/probe-typfehler.mjs`: `scripts/lib/probe-typfehler.mjs(2,14): error TS2322: Type 'string' is not assignable to type 'number'.`, Exit 2
  - **Dauer `npm run typecheck`:** vorher (3 Projekte) 16,5 s, nachher (4 Projekte) 17,4 s.
  - Geprüft: `npm run lint`, `npx vitest run --project lint`, `npm run build`, `npm run quality:change -- --base feature/fundament` (Exit 0, nur Bestandsbefunde; `applied` in `TicketDetails.test.ts` hat durch die ausgeschriebenen Fälle mehr Zweige, Testdatei, nicht gated). `npm run check` und volle Tests nicht gelaufen (Speicher).
- 2026-12-09, Koordinator: `quality:change` gegen den Stand nach der Formatierung (ff364354) meldete zwei neue Befunde aus diesem Paket: die Suche nach `claude.exe` doppelt in `scripts/measure/measure-pty-start.mjs` und `record-cold-start.mjs` und einen CRAP-Befund im Filter von `scripts/package/licenses.mjs`. Behoben in 317b098c (`scripts/lib/claude-exe.mjs`, Schlüssel `name@version`); danach Urteil `warn`, nur Testdateien ohne Gate.
- 2026-12-09, Koordinator, Abschluss Welle 0: `npm run check` grün (482 Testdateien, 5357 Tests), `npm run test:e2e` grün (fake 103, real 3, sprache 1, englisch 1), `quality:change` gegen den Stand nach der Formatierung (ff364354) ohne neuen Befund mit Gate; Reviews Standards und Spezifikation eingearbeitet (bc36e9fb). CI auf PR 20, Stand e553c8be: Prüfungen grün unter Windows, macOS und macOS mit Node 26 (https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), Electron E2E grün unter Windows und macOS (https://github.com/MichaelKayos/Minimap/actions/runs/48414495287; macOS im zweiten Versuch, der erste bekam keinen Runner). Kriterien abgehakt, in die Prüfspalte.
