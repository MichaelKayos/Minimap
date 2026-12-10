# 85: Zeilen je Datei mit ESLint begrenzen

**What to build:** `max-lines` in ESLint: höchstens 400 Codezeilen je Datei unter `src/`, 450 unter `tests/`; vorerst als Warnung.

**Type:** task

**Status:** ready-for-agent

Bezug: Entscheidung vom 10. Dezember 2026 (Gespräch während Welle 4 der [Politur](../../technik/specs/politur.md)).

## Entwurf

`max-lines` mit `skipBlankLines` und `skipComments` (Codezeilen, nicht `wc -l`): 400 für `src/**/*.{ts,vue}`, 450 für `tests/**/*.{ts,mjs,cjs}`. Zu Beginn `warn`, damit `npm run lint` nicht scheitert; die Dateien darüber werden nach und nach geteilt. Sobald keine Warnung mehr übrig ist, wird daraus `error`. `eslint.config.js` liegt außerhalb und ist ausdrücklich ausgenommen (codebase-quality/83).

## Abnahmekriterien

- [x] `npm run lint` warnt für jede Datei über der Grenze und scheitert nicht daran.
- [ ] Die Zahl der Warnungen steht mit Datum im Ticket und fällt mit jeder Welle.
- [ ] Bei 0 Warnungen: `error` statt `warn`.

## Comments

- 2026-12-10, angelegt und eingebaut (Koordinator). Stand auf feature/fundament nach 4.7: 33 Dateien über der Grenze, 16 unter `src/`, 17 unter `tests/`. Die größten: `tests/e2e/fake/14-datei-neben-vollbild.e2e.mjs` 1.659, `tests/unit/main/workflow/workflow.test.ts` 1.163, `src/shared/i18n/de/workflow.ts` 942, `src/shared/i18n/en/workflow.ts` 925, `EnvironmentView.vue` 787 (4.5 teilt sie), `CanvasView.vue` 685. Offen: Gelten die Sprachkataloge unter `src/shared/i18n/` mit, oder teilt man sie nach Bereichen?
- 2026-12-10, Ende Welle 4: 32 Warnungen (15 `src/`, 17 `tests/`); `EnvironmentView.vue` ist unter der Grenze (app-rahmen/51).
