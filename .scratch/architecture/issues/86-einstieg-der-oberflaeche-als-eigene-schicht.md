---
stage: verify
---
# 86: Einstieg der Oberfläche als eigene Schicht statt Unterdrückung

**Früher:** `technik/158`

**What to build:** `78` hat in `eslint.config.js` Schichten für die Oberfläche eingeführt: `renderer-pure` (Zeile 69) umfasst jede `*.ts` in `src/renderer/src`, die nicht unter `stores/`, `composables/` oder `components/` liegt, und reine Module dürfen weder `vue` noch `pinia` noch einen Store importieren (Zeilen 122–127). `src/renderer/src/main.ts` fällt darunter, obwohl es der Einstieg ist: Es baut die App mit `createApp` und `createPinia` auf, und das ist seine Aufgabe. Heute stehen dafür zwei Einträge für `boundaries/dependencies` in `eslint-suppressions.json` (Zeile 142), und `tests/lint/unterdrueckungen.test.ts` führt den Schlüssel (Zeile 45). Eine Unterdrückung sagt „das gehört weg“; beim Einstieg stimmt das nicht. Danach ist der Einstieg eine eigene Schicht mit eigener Regel, und die beiden Einträge sind weg.

**Type:** task

**Status:** resolved

**Blocked by:** 78

Bezug: [143](78-schichtbrueche-in-der-oberflaeche.md), Lint-Regel der Schichten; [157](85-reaktive-module-in-ihre-schicht.md), Hinweis zu `main.ts` im Entwurf. Plan: [Fundament](../specs/fundament.md), Welle 4 (Nacharbeit).

## Entwurf

- In `eslint.config.js` ein Element `renderer-entry` nur für `src/renderer/src/main.ts`, vor `renderer-pure` eingeordnet, damit die Datei nicht mehr als rein gilt. Der Einstieg darf `vue`, `pinia`, Stores, Composables, Komponenten und reine Module importieren; niemand importiert den Einstieg.
- Gibt es weitere Einstiege der Oberfläche mit derselben Rolle (etwa den Einstieg eines Workers wie `render.worker`), prüfen und unter `## Comments` festhalten, ob sie dazugehören; aufgenommen wird nur, was wirklich ein Einstieg ist.
- Die Grenzen in `.fallowrc.jsonc` kennen die Schicht nur, wenn sie dort heute schon nach Schichten unterscheiden; sonst bleibt fallow unverändert.
- Beispiele im Lint-Test der Schichten (`tests/lint/schichten-der-oberflaeche.test.ts`): Der Einstieg darf `pinia` importieren; ein reines Modul darf es weiter nicht; ein Modul, das den Einstieg importiert, wird gemeldet.
- Keine andere Regel wird gelockert; die Ausnahme gilt für genau diese Datei, nicht für ein Muster wie `*.ts` im Wurzelordner.
- Nicht Teil davon: die anderen Einträge der Schichtregel (`85`).

## Abnahmekriterien

- [x] `eslint-suppressions.json` enthält keinen Eintrag mehr für `src/renderer/src/main.ts`; `tests/lint/unterdrueckungen.test.ts` ist entsprechend gekürzt.
- [x] Der Lint-Test der Schichten zeigt: Der Einstieg darf `vue` und `pinia` importieren, ein reines Modul weiterhin nicht, und den Einstieg importiert niemand.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `78`/`85` (der Einstieg `main.ts` steht als Unterdrückung in der Liste der Schichtregel).
- 2026-12-09, Hinweis aus dem Review von `performance/03`: `measureStartup` ruft seit `performance/03` `App.vue` (`onMounted`) statt `main.ts`, weil `main.ts` nach der Schichtregel keinen Store importieren darf. Der Kopfkommentar in `src/renderer/src/stores/start-report.ts` nennt noch `main.ts`. Ob der Aufruf mit der eigenen Schicht für den Einstieg nach `main.ts` zurückgehört, hier entscheiden und den Kommentar berichtigen.
- 2026-12-09, umgesetzt: Element `renderer-entry` (nur `src/renderer/src/main.ts`, `mode: 'full'`, weil `mode: 'file'` nur den Dateinamen vergleicht und die Datei weiter als rein galt) vor den übrigen Schichten in `eslint.config.js`; neue Regel „niemand importiert den Einstieg“; der Eintrag in `eslint-suppressions.json` und der Schlüssel in `tests/lint/unterdrueckungen.test.ts` sind weg. Die Beispiele stehen in `tests/lint/schichten-der-oberflaeche.test.ts` (Einstieg darf `vue`/`pinia`, ein reines Modul weiter nicht, vier Schichten werden beim Import des Einstiegs gemeldet).
- 2026-12-09, `measureStartup` bleibt in `App.vue`: Der Aufruf braucht `startReport.markFirstPaint()`, also einen Store, und die Einstiegsdatei hat im Eintrags-Budget (`scripts/entry-budget.json`) nur rund 690 Bytes Luft, die der zusätzliche Import samt Aufruf nicht sicher einhält; das Budget wird nicht angehoben. Berichtigt ist nur der Kopfkommentar in `stores/start-report.ts` (nennt jetzt `App.vue`). Nicht ausprobiert, ob es passen würde.
- 2026-12-09, weitere Einstiege: `.fallowrc.jsonc` kennt `renderer-shell` (index.html, App.vue, main.ts) bereits und unterscheidet nicht nach der Schicht, bleibt unverändert. Der Einstieg eines Workers (`render.worker`) wurde nicht geprüft und ist nicht aufgenommen.
- 2026-12-09, `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (fallow nur berichtend); `npm run quality:change -- --base feature/fundament`: „No issues in 5 changed files“. Kein E2E, nichts für Windows oder macOS geprüft.
- 2026-12-09, Review: Kriterien selbst geprüft. Beide Lint-Tests grün (`tests/lint/schichten-der-oberflaeche.test.ts`, `tests/lint/unterdrueckungen.test.ts`, 10 Tests); `eslint` über `main.ts` ohne Befund. Die Ausnahme gilt nur für genau diese Datei: Proben mit `pinia`-Import in `src/renderer/src/main-probe.ts`, `xmain.ts` und `probe/main.ts` werden weiter als reines Modul gemeldet. Keine andere Regel gelockert, keine neue Unterdrückung. Den offenen Schritt des Entwurfs (weitere Einstiege) im Review nachgeholt: `search/search.worker.ts` und `preview/render.worker.ts` importieren nur reine Module ihres Ordners, weder `vue` noch `pinia` noch einen Store, und werden über `new Worker(new URL(…))` geladen, nicht importiert; sie sind ohne Befund als reine Module und gehören nicht in `renderer-entry`. Hinweis: `mode: 'full'` ist in `eslint-plugin-boundaries` veraltet und gibt bei jedem Lauf eine Warnung aus (vorher keine); der vorgeschlagene Ersatz `partialMatch: false` greift für eine Datei nicht (im Review probiert, `main.ts` gilt dann wieder als rein). Der Weg, den das Plugin nennt, sind Datei-Deskriptoren (`boundaries/files`); kein Grund für einen Rückweg, aber vor dem nächsten großen Versionssprung des Plugins nötig.
