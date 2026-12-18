---
stage: verify
---

# 28: Typbasierte Lint-Regeln: vergessene Promises und unvollständige `switch`

**Früher:** `codebase-quality/65`

**What to build:** ESLint läuft ohne Typinformation. `no-floating-promises`, `no-misused-promises` und `switch-exhaustiveness-check` sind darum aus. `src` hat 163 `void f()`-Aufrufe und 26 `switch`; die Fehler in den Nachrichten-Handlern (Review 3.5) hätte die erste Regel gefunden.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.2. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- In `eslint.config.js` für `src/**`: `languageOptions.parserOptions = { projectService: true, extraFileExtensions: ['.vue'] }` und die drei Regeln als Fehler.
- Heutige Befunde: beheben, wo es eine Zeile ist; den Rest in `eslint-suppressions.json` aufnehmen (die Liste darf danach nur schrumpfen). Die Zahl je Regel steht unter `## Comments`.
- Laufzeit von `npm run lint` vorher und nachher messen und festhalten. Wird ESLint deutlich langsamer, die typbasierten Regeln in einen eigenen Lauf legen.
- oxlint bleibt der erste Durchlauf; prüfen, ob oxlint eine der drei Regeln typbasiert kann, und sie dann dort einschalten (jede Regel läuft nur einmal, Spezifikation des Bereichs).

## Abnahmekriterien

- [x] Ein Aufruf einer `async`-Funktion ohne `await`, `void` oder `catch` in `src/` lässt `npm run lint` scheitern (Test in `tests/lint/`).
- [x] Ein `switch` über eine Vereinigung ohne alle Fälle lässt `npm run lint` scheitern (Test).
- [x] Die Zahl der Unterdrückungen je Regel und die Laufzeit stehen unter `## Comments`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.2.
- 2026-12-09, umgesetzt (Agent). Befunde je Regel beim Einschalten, alle behoben, keine neue Unterdrückung: `eslint-suppressions.json` und `allowedKeys` bleiben unverändert (39 Schlüssel).
  - `no-floating-promises`: 9. Sieben Aufrufe von `terminals.openSession`, `showFile` und `back` (EnvironmentView.vue ×3, TicketImageView.vue, TicketSessionItem.vue, TicketStateActions.vue, stores/workflow.ts) bekommen `void`, wie die übrigen Aufrufe derselben Funktionen. `window.loadURL` und `window.loadFile` in `src/main/windows.ts` bekommen `.catch(… logError('Fenster laden', …))`: Hier war eine unbehandelte Ablehnung möglich (Laden schlägt fehl); sie landete bisher im globalen Handler `unhandledRejection` des Loggers, jetzt mit eigenem Namen im selben Log. Der Mock in `tests/unit/main/windows.test.ts` liefert dafür ein Promise.
  - `no-misused-promises`: 4. `setTimeout(poll)` in `sessions/activity.ts` und `setTimeout(startPush)` in `sessions/index.ts` werden `() => void …()`; beide Funktionen fangen ihre Fehler selbst. `run: () => void canvas.restore()` in CanvasView.vue wie `retry` daneben. Der Nachrichten-Handler in `preview/render.worker.ts` ist nicht mehr `async`, sondern `void runJob(job).then(postMessage)`; gleiches Verhalten (`runJob` fängt selbst).
  - `switch-exhaustiveness-check`: 6, alle ein `switch` mit `default`, dem Fälle fehlten (die Regel zählt `default` nicht als vollständig). Die fehlenden Fälle stehen jetzt vor dem `default`, das bleibt (Werte von außen, etwa eine Form aus einer Canvas-Datei, laufen weiter dort hinein): `explorer/canvas-file.ts`, `explorer/save.ts` ×2 (davon einmal `case undefined` für `error.code`), `canvas/shape-geometry.ts`, `workflow/template-tab.ts`, `shared/workflow/apply-change.ts` (`factsNeeded`, elf Fälle; mehr als eine Zeile, aber nur Fallmarken, darum behoben statt aufgenommen).
  - Echte Fehler fanden die Regeln nicht; am nächsten dran ist `loadURL`/`loadFile` oben.
- Laufzeit `npm run lint` (oxlint + ESLint, Linux, 8 Kerne, andere Agenten liefen mit): vorher 11,4 s und 10,9 s, höchstens 0,70 GB Speicher; nachher 30,1 s und 29,7 s, höchstens 1,82 GB. Den Großteil trägt das Typprogramm (laut `TIMING` 8,7 s bei `no-misused-promises`, der ersten typbasierten Regel je Datei).
- Abweichung vom Entwurf: Die typbasierten Regeln laufen nicht in einem eigenen Lauf, obwohl ESLint deutlich langsamer wird. Gemessen: Ein eigener Lauf nur mit den drei Regeln über `src` braucht allein 19,7 s und 1,8 GB, weil er dieselben Dateien noch einmal parst; nacheinander wäre `npm run lint` damit nicht schneller (≈ 11 + 20 s), nebeneinander bräuchte es mehr Speicher. Gewonnen wäre nur ein schneller `eslint .` ohne Typen; das Kriterium verlangt aber, dass `npm run lint` scheitert. Wer das trotzdem will: eigener Konfigurationsblock hinter einer Umgebungsvariable oder eigene Konfigurationsdatei mit eigener Unterdrückungsdatei (sonst meldet ESLint die Einträge für `no-restricted-imports` als ungenutzt).
- Abweichung vom Entwurf: Neue Datei `tsconfig.json` im Wurzelordner, nur mit Verweisen auf `tsconfig.node.json` und `tsconfig.web.json` (`files: []`). `projectService` sucht das nächste `tsconfig.json`; ohne sie fand er keine Datei aus `src` (565 Lesefehler). `npm run typecheck` nutzt weiter `-p`. Nicht geprüft: ob Vite/electron-vite beim Bauen (`npm run build`) die neue Datei anders auswerten; die Unit-Tests über Vitest laufen grün.
- Abweichung vom Entwurf: `tsconfigRootDir: import.meta.dirname` zusätzlich, damit ESLint aus jedem Arbeitsordner dasselbe tsconfig findet.
- Die Grenztests (`grenzen`, `luecken-der-regeln`, `oberflaeche-links`) prüfen ausgedachte Dateien (`…/probe.ts`), die kein tsconfig kennt; mit Typinformation meldete ESLint dort nur einen Lesefehler. Sie laufen jetzt über `tests/lint/ohne-typen.ts` (Typinformation und die drei Regeln aus). Die neuen Regeln prüft `tests/lint/typbasiert.test.ts` an echten Dateien in main, shared, Oberfläche und einer .vue-Datei. Folge für später: Eine neue Datei unter `src/`, die weder `tsconfig.node.json` noch `tsconfig.web.json` einschließt, lässt `npm run lint` mit einem Lesefehler scheitern.
- oxlint: Typbasierte Regeln (`--type-aware`) gibt es in oxlint 1.97 nur mit dem Zusatzpaket `oxlint-tsgolint` (oder `tsrs`); ohne meldet oxlint „Failed to find type-aware linter executable“. Das Paket nennt das Ticket nicht, darum nicht aufgenommen; die drei Regeln laufen nur in ESLint, also je einmal. Mit `oxlint-tsgolint` ließen sie sich nach oxlint verlegen, was die Laufzeit oben senken dürfte (nicht gemessen).
