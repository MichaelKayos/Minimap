---
stage: verify
---

# 41: Verbesserungsliste aus dem Linter

**What to build:** Strengere Regeln melden Warnungen, und `npm run lint:liste` macht daraus eine Liste zum Abhaken. Regeln ohne heutigen Verstoß sind gleich Fehler.

**Type:** task

**Status:** ready-for-agent

Auftrag des Nutzers vom 1. Januar 2027: `any` verbieten, TypeScript und Linter streng, fehlende Regeln als Warnung mit Arbeitsliste.

## Befund

- `strict` mit `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` und weiteren Schaltern gilt. Ausgeschriebenes `any` ist ein Fehler (`typescript/no-explicit-any`).
- Lücke: `any`, das aus Bibliotheken oder `JSON.parse` kommt, meldete niemand. In `src` sind das 108 Stellen.
- E2E-Dateien und Skripte laufen mit `noImplicitAny: false` (quality/34), siehe 43.

Gemessen in der CI, Lauf 53194988166 auf `1378cab02c`.

## Abnahmekriterien

- [ ] `.oxlintrc.verbesserung.json` enthält die Regeln als Warnung; `npm run lint` und die Tore der CI lesen sie nicht.
  - Prüfung: standard · `tests/unit/scripts/lint-liste.test.ts`, CI · manual
- [ ] `npm run lint:liste` schreibt je Regel die Dateien mit Zeilen zum Abhaken, die kleinste Regel zuerst.
  - Prüfung: standard · Test und Aufruf · manual
- [ ] Der Workflow „Entwicklungsmetriken“ legt die volle Liste wöchentlich als Artefakt ab.
  - Prüfung: standard · Lauf von Hand nach dem Merge · manual
- [ ] Regeln und Compiler-Schalter ohne heutigen Verstoß sind Fehler.
  - Prüfung: standard · oxlint und Typprüfung in der CI · manual

## Comments

- 2027-01-01, bewusst nicht aufgenommen, weil sie hier vor allem Lärm melden: `strict-boolean-expressions` (4886 in `src`), `no-confusing-void-expression` (2025), `no-implicit-coercion` (1531), `unbound-method` (1012; Fabrikfunktionen ohne `this`), `require-await` (281), `no-promise-executor-return`, `no-unmodified-loop-condition`, `no-meaningless-void-operator`.
- 2027-01-01, Grenze: oxlint prüft `.vue` nicht mit Typen. Die Liste umfasst nur `src`, nicht Tests und Skripte; dort wären es Zehntausende, meist aus Attrappen.
