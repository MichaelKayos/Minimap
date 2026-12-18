---
stage: verify
---

# 37: Zeilen je Datei mit ESLint begrenzen

**Früher:** `codebase-quality/85`

**What to build:** `max-lines` in ESLint: höchstens 400 Codezeilen je Datei unter `src/`, 450 unter `tests/`; vorerst als Warnung.

**Type:** task

**Status:** ready-for-agent

Bezug: Entscheidung vom 10. Dezember 2026 (Gespräch während Welle 4 der [Politur](../../architecture/specs/politur.md)).

## Entwurf

`max-lines` mit `skipBlankLines` und `skipComments` (Codezeilen, nicht `wc -l`): 400 für `src/**/*.{ts,vue}`, 450 für `tests/**/*.{ts,mjs,cjs}`. Zu Beginn `warn`, damit `npm run lint` nicht scheitert; die Dateien darüber werden nach und nach geteilt. Sobald keine Warnung mehr übrig ist, wird daraus `error`. `eslint.config.js` liegt außerhalb und ist ausdrücklich ausgenommen (36).

## Abnahmekriterien

- [x] `npm run lint` warnt für jede Datei über der Grenze und scheitert nicht daran.
- [x] Die Zahl der Warnungen steht mit Datum im Ticket und fällt mit jeder Welle.
- [x] Bei 0 Warnungen: `error` statt `warn`.

## Comments

- 2026-12-10, angelegt und eingebaut (Koordinator). Stand auf feature/fundament nach 4.7: 33 Dateien über der Grenze, 16 unter `src/`, 17 unter `tests/`. Die größten: `tests/e2e/fake/14-datei-neben-vollbild.e2e.mjs` 1.659, `tests/unit/main/workflow/workflow.test.ts` 1.163, `src/shared/i18n/de/workflow.ts` 942, `src/shared/i18n/en/workflow.ts` 925, `EnvironmentView.vue` 787 (4.5 teilt sie), `CanvasView.vue` 685. Offen: Gelten die Sprachkataloge unter `src/shared/i18n/` mit, oder teilt man sie nach Bereichen?
- 2026-12-10, Ende Welle 4: 32 Warnungen (15 `src/`, 17 `tests/`); `EnvironmentView.vue` ist unter der Grenze (app-rahmen/51).
- 2026-12-10, Entscheidung im Gespräch nach Welle 5: Große Dateien werden über `max-lines` abgebaut, ohne eigene Pakete. Die Zahl der Warnungen wird ein Deckel als Zahl (heute 32), wie `MAX_HEALTH_FINDINGS`: mehr scheitert in `npm run check`, weniger meldet „senken“. Das baut [38](38-ratsche-fuer-max-lines.md) (Paket 6.4), nach dem Teilen der Sprachkataloge in [architecture/111](../../architecture/issues/111-workflow-katalog-teilen.md) (Paket 6.5; die Kataloge werden geteilt, nicht ausgenommen). Regel ab jetzt: Jede Änderung an einer Datei über der Grenze teilt sie mit.
- 2026-12-10, Entscheidung des Menschen nach dem Review von Welle 6: Die Zeilengrenze wird als Fehler durchgesetzt, sobald es keine Warnungen mehr gibt; bis dahin ist sie ein Deckel, und eine Datei über der Grenze wächst nicht (wer sie ändert, teilt sie, wo es sich anbietet). Ebenso werden die Warnungen von fallow zu Fehlern, sobald ihre Befunde abgebaut sind. Die Urteile in `scripts/lib/max-lines-ceiling.mjs` und `health-ceiling.mjs` melden das bei 0; festgehalten in `docs/architecture.md` und `.scratch/quality/spec.md`.
- 2026-12-12, umgesetzt nach der Entscheidung vom 10. Dezember: Keine Datei liegt mehr über der Grenze (Runden auf PR 20: d7e04a79, 181bdc37, 6fb2ff7a und das Teilen der Testdateien). `max-lines` ist in `eslint.config.js` ein Fehler; der Deckel `MAX_LONG_FILES`, `scripts/lib/max-lines-ceiling.mjs`, sein Test und der Formatter `scripts/quality/lint-formatter.mjs` sind entfallen, `npm run lint` ist wieder `oxlint && eslint .`. Zugleich blockieren Duplikate, und `MAX_HEALTH_FINDINGS` steht auf 0.
- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): [`eslint.config.js`](../../../eslint.config.js) setzt `max-lines` seit `fc09b990` für `src` (400) und `tests` (450) auf `error`. Der dokumentierte Verlauf umfasst 33 und 32 Warnungen, den Deckel von 30 und später 27 in [38](38-ratsche-fuer-max-lines.md) und die Umstellung bei 0. Der Prüflauf zur Abnahme der Fehlerstufe steht aus.

- 2026-12-12, `npm run check` auf `8c9ba442` mit vier Vitest-Workern bestanden. 719 Dateien, 8.469 Tests bestanden, 34 übersprungen. Build, Einstiegsbudget und Qualität grün. `npm run quality:change -- --base 324d9e2c` ohne neuen Befund.
