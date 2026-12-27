---
stage: verify
---

# 33: Lint-Tests entschlacken: Deckel als Zahl, keine festen Pfade, Budget am gebauten Paket

**Früher:** `codebase-quality/74`

**What to build:** Die Tests unter `tests/lint/` brechen nicht mehr bei einem reinen Umzug: Deckel als Zahl, keine festen Pfade, das Einstiegsbudget misst den gebauten Einstieg.

**Type:** task

**Blocked by:** 32

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 0.3. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7 und 1. **Was:** Urteile je Datei in `tests/lint/`:

| Datei | Urteil |
|---|---|
| `abhaengigkeiten-exakt`, `anker-mit-rueckfall`, `fixtures-ort`, `gestaltung`, `pfade-im-buendel`, `typbasiert`, `zustand-auf-modulebene`, `ohne-typen.ts` | bleiben |
| `feste-texte` | bleibt vorerst; die Liste der Ausnahmen wird nach Muster statt nach Dateipfad geführt |
| `komponenten-ohne-schreiben`, `luecken-der-regeln`, `schichten-der-oberflaeche` | bleiben; importieren ihre Listen aus `eslint.config.js`, statt sie zu kopieren; `luecken-der-regeln` und `grenzen` teilen eine Tabelle von Fällen |
| `einstiegsbudget` | bleibt, zieht zu den Unit-Tests der Skripte; das Budget misst den gebauten Einstieg (`out/renderer/assets/index-*.js`) und die verbotenen Pakete, nicht Quellbytes |
| `unterdrueckungen` | Deckel als Zahlen (Dateien und Summe), nicht als Liste von Schlüsseln |
| `e2e-treiber` | wird zu `no-restricted-imports` auf die Namen des Geschirrs |
| `gebuendelte-pakete` | die Liste entsteht aus dem Build, statt dreimal gepflegt zu werden |
| `fenster-tasten`, `grenzen`, `speicher-der-oberflaeche` | kürzen: Listen „früherer“ Dateien und die Fälle für das nicht vorhandene `src/main/features/` streichen; Probedateien per Glob wählen |
| `oberflaeche-links`, `session-namen` | löschen (die Regel selbst läuft in `npm run lint`; die Session ohne Titel prüft ein Komponententest) |
| `reduzierte-bewegung` | eine globale Regel für `prefers-reduced-motion` in den Stilen der App, dann löschen |

## Abnahmekriterien

- [x] Probe: In einem Arbeitsbaum wird eine beliebige Datei unter `src/main` und eine unter `src/renderer/src` umbenannt und ihre Importe angepasst; `npx vitest run --project lint` und `npm run quality` bleiben ohne weitere Änderung grün. Die Probe wird verworfen.
- [x] Kein Test unter `tests/lint/` enthält ein Literal eines Pfads unter `src/`, außer als Glob oder als erfundene Datei für einen Regeltest.
- [x] Das Budget für den Einstieg schlägt an, wenn `@xyflow/vue` oder `shiki` im Einstieg landet oder der gebaute Einstieg über der Toleranz wächst (je ein Test).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.

- 2026-12-09, umgesetzt im Arbeitsbaum `pol/codebase-quality-74` (noch nichts abgehakt, Status unverändert).

  **Je Datei in `tests/lint/`**
  - `abhaengigkeiten-exakt`, `anker-mit-rueckfall`, `fixtures-ort`, `pfade-im-buendel`, `zustand-auf-modulebene`, `ohne-typen.ts`: unverändert (sie lesen nur Ordner, keine Dateien).
  - `gestaltung`: die Besitzer fester Werte (`App.vue`, `colors.ts`, `terminal-look.ts`, `diagram.ts`) stehen als Muster `**/<name>`, nicht als Pfad.
  - `typbasiert`: die vier Dateien mit Typen kommen per Glob je Ordner (`real('src/main/**/*.ts')` …).
  - `feste-texte`: die Ausnahmen gelten nach Muster `**/prompt.ts` usw. plus Textstück (`matchesGlob`), nicht nach Pfad.
  - `komponenten-ohne-schreiben`: die Listen kommen aus `eslint.config.js` (`componentApiAllowed`, `componentApiTemporary`, benannte Exporte), Probedateien erfunden.
  - `schichten-der-oberflaeche`: Probedateien liegen in den Ordnern, die `rendererLayers` in `eslint.config.js` nennt (Export); Importziele per Glob auf eine vorhandene Datei der Schicht.
  - `luecken-der-regeln`: Node-Globals (`nodeGlobalNames`) und Node-Module (`rendererImports`) aus `eslint.config.js`; teilt mit `grenzen` die neue Tabelle `tests/lint/proben.ts` (erfundene Datei je Ort, `findings`, `source`, `importPath`).
  - `grenzen`: Fälle für `src/main/features/` und die Liste „früherer“ Dateien (Ausnahmeliste des Page-Ports) gestrichen; Probedateien aus `proben.ts`; die Suchen über `src/main` vergleichen Muster (`matchesGlob`) statt Dateinamen; die Datei für den Ratschen-Fall ist die erste vorhandene aus `eslint-suppressions.json`; der Pfad der App-Hülle kommt als Export `appShellAdapter` aus der Konfiguration.
  - `fenster-tasten`, `speicher-der-oberflaeche`: Liste „früherer Zuhörer“ und die Prüfung echter Dateien gestrichen; Probedateien erfunden bzw. `windowKeyFile` aus der Konfiguration.
  - `unterdrueckungen`: Deckel als Zahlen (höchstens 23 Dateien, höchstens 26 Unterdrückungen insgesamt), keine Liste von Schlüsseln.
  - `e2e-treiber`: gelöscht; `no-restricted-imports` in `eslint.config.js` für `tests/e2e/**/*.e2e.mjs` auf `evaluateMain`, `nextWindow`, `windowIdOf`, `cdp` aus `harness.mjs`, auch als Namespace-Import (mit einer Probedatei geprüft, `npm run lint` bleibt grün). `main`, `mockMain`, `electronApp` exportiert das Geschirr nicht.
  - `oberflaeche-links`, `session-namen`: gelöscht. Die Regel `vue/no-restricted-static-attribute` steht in `eslint.config.js` für `src/renderer/**/*.vue` und läuft in `npm run lint`. Neu: `tests/unit/renderer/src/components/sessions/session-without-title.ssr.test.ts` (4 Tests: Kachel, Kopfzeile, Auswahl daneben, Listen „Beendet“/„Archiv“ zeigen eine Session ohne Titel als „Unbenannte Session“, nie „–“).
  - `reduzierte-bewegung`: gelöscht. Neu in `src/renderer/src/App.vue` (globale Stile, im vorhandenen `@media (prefers-reduced-motion: reduce)`-Block von testing/27, vor `.spinner` und der xterm-Regel): `*, *::before, *::after` mit `animation-duration`/`transition-duration: 0.01ms`, `animation-iteration-count: 1`, `scroll-behavior: auto`. Die Regeln der Komponenten bleiben.
  - `gebuendelte-pakete`: gelöscht. Die drei Stellen waren `scripts/quality/bundled-in-renderer.mjs` (für `licenses.mjs`), `toolingDependencies` in `.fallowrc.jsonc` und der Test, der den Quellbaum las. Jetzt gibt es eine Liste, `toolingDependencies` in `.fallowrc.jsonc` (fallow liest sie nur dort); `scripts/package/licenses.mjs` liest sie von dort (`scripts/lib/bundled-packages.mjs`), `bundled-in-renderer.mjs` ist weg. Aus dem Build kommt die Prüfung: ein Vite-Plugin (`scripts/quality/entry-report.mjs`, in `electron.vite.config.ts` für die Seite und die Arbeits-Threads) schreibt `out/renderer/.vite/entry-report-<name>.json`; `npm run budget` meldet jedes gebündelte Paket aus `devDependencies`, das in der Liste fehlt. Warum nicht die Liste selbst aus dem Build: `vue` taucht im Build nicht als Paket auf (nur `@vue/*`, `vue` ist eine reine Weiterleitung), und `shiki`, `markdown-it`, `pele` stecken nur im Arbeits-Thread; die Lizenzdatei verlöre `vue`. Fehlt ein Eintrag, meldet fallow nur eine Warnung, darum die Prüfung am Build.
  - `einstiegsbudget`: gelöscht und nach `tests/unit/scripts/entry-budget.test.ts` gezogen (Skript-Tests gab es bisher nicht; `tsconfig.node.json` nimmt `tests/unit/scripts` auf). Das Budget misst den gebauten Einstieg: `scripts/quality/entry-budget.mjs` (`npm run budget`) liest nach `npm run build` den Bericht des Plugins; `check` ruft jetzt `npm run build && npm run budget` vor `npm run quality`, `quality.mjs` misst nicht mehr mit `fallow list --entry-weight`. Der Unit-Test prüft die Logik mit erfundenen Berichten: je ein Test für `@xyflow/vue` im Einstieg, `shiki` im Einstieg und einen Einstieg über der Toleranz, dazu Stand, Toleranz, fehlender Bericht, `entryReport` (statische Importe zählen, `import()` nicht) und die Liste der Pakete.

  **Neues Budget** (`scripts/quality/entry-budget.json`): `eagerBytes` 1 739 793 (gemessen: `assets/index-*.js` samt statischen Importen, nach `npm run build`, vorher 1 198 667 Quellbytes bei fallow), Toleranz 5 % (Grenze 1 826 782). Begründung: 5 % blieb wie bisher; das sind rund 87 kB, genug für gewöhnliches Wachstum der Seite, aber weniger als die kleinste nachgeladene Ansicht (WorkflowView 328 kB, CanvasView 577 kB): Zöge jemand eine davon oder `@xyflow/vue` statisch in den Einstieg, schlägt es an. Die Bytes sind die minifizierten des Builds und ändern sich mit Paketaktualisierungen; dann den Stand neu messen.

  **Zahlen:** Tests in `tests/lint/` vorher 193 (21 Dateien), nachher 179 (15 Dateien); dazu 10 neue in `tests/unit/scripts/` und 4 neue SSR-Tests zur Session ohne Titel. Zeilen in `tests/lint/` vorher 2342, nachher 1866 (mit der neuen `proben.ts`, 67 Zeilen).

  **Proben**
  - Probe 1 (Arbeitsbaum `probe-74` unter dem Scratchpad, danach entfernt): `src/main/environment/folders.ts` nach `src/main/explorer/folders.ts` und `src/renderer/src/shell/format.ts` nach `src/renderer/src/sessions/format.ts` verschoben, alle relativen Importe (auch `vi.mock`) angepasst. `npm run typecheck` grün, `npx vitest run --project node tests/lint`: 15 Dateien, 179 Tests grün, `npm run quality` Exit 0, ohne weitere Änderung. (Das Projekt, in dem `tests/lint` läuft, heißt `node`; `--project lint` gibt es nicht.) Verworfen.
  - Probe 2 (grep nach Pfaden unter `src/` in `tests/lint/`): übrig sind nur Ordner (`src/main`, `src/renderer/src`, `src/shared`, `src/preload` für Suchen), Globs (`src/main/**/*.ts`, `src/main/ipc/*.ts` …), erfundene Dateien (`…/probe.ts`, `…/Probe.vue`, Tabelle in `proben.ts`) und der Import von `src/shared/contract` in `komponenten-ohne-schreiben`. Eine Ausnahme: `src/main/adapters/platform/index.ts` in `grenzen` (die Datei, die die Konfiguration selbst nennt; sie ist in `eslint.config.js` kein Export, das gehört zu Paket 0.4).
  - `npm run typecheck`, `npm run lint`, `npm run quality` grün; `npm run budget` nach `npm run build` Exit 0. `npm run check` und `npm test` nicht ausgeführt (Speicher).
- 2026-12-09, Koordinator, Nachtrag nach dem Merge: (1) Die globale Regel für „weniger Bewegung“ in `src/renderer/src/App.vue` setzt Dauern jetzt auf `0s` statt `0.01ms` (2da0da89). Mit `0.01ms` war der E2E-Fall `05-raster-und-terminal:424` rot, er erwartet `transitionDuration` `0s` (gefunden bei testing/28). (2) `.github/workflows/checks.yml` bekam im Merge f0640499 die Schritte `npm run build` und `npm run budget`, sonst prüfte CI das Budget nicht mehr. (3) Probe 1 lief damals mit `--project node`, weil es das Projekt `lint` (infrastructure/26) noch nicht gab; Wiederholung siehe unten.
- 2026-12-09, Koordinator, Probe 1 wiederholt auf dem Stand nach Welle 0 (nach 73, 75 und 76): `src/main/environment/folders.ts` → `src/main/explorer/folders.ts`, `src/renderer/src/shell/format.ts` → `src/renderer/src/sessions/format.ts`, nur Importe angepasst. Typprüfung grün, `npx vitest run --project lint` 16 Dateien, 210 Tests grün, `npm run quality` Exit 0. Arbeitsbaum gelöscht.
- 2026-12-09, Koordinator, Abschluss Welle 0: `npm run check` grün (482 Testdateien, 5357 Tests), `npm run test:e2e` grün (fake 103, real 3, sprache 1, englisch 1), `quality:change` gegen den Stand nach der Formatierung (ff364354) ohne neuen Befund mit Gate; Reviews Standards und Spezifikation eingearbeitet (bc36e9fb). CI auf PR 20, Stand e553c8be: Prüfungen grün unter Windows, macOS und macOS mit Node 26 (https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), Electron E2E grün unter Windows und macOS (https://github.com/MichaelKayos/Minimap/actions/runs/48414495287; macOS im zweiten Versuch, der erste bekam keinen Runner). Kriterien abgehakt, in die Prüfspalte.
