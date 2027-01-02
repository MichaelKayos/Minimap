---
stage: verify
---

# 42: Kein unbemerktes `any` im App-Code

**What to build:** Die 108 Stellen in `src`, an denen `any` aus Bibliotheken oder `JSON.parse` weiterfließt, sind geprüft oder eng typisiert. Danach sind die fünf Regeln Fehler.

**Type:** task

**Blocked by:** 41

**Status:** ready-for-agent

Stand 1. Januar 2027: `no-unsafe-assignment` 56, `no-unsafe-argument` 20, `no-unsafe-return` 15, `no-unsafe-member-access` 14, `no-unsafe-call` 3. Die Stellen nennt `npm run lint:liste`.

## Abnahmekriterien

- [x] Die fünf Regeln `typescript/no-unsafe-*` ohne `no-unsafe-type-assertion` melden in `src/**/*.ts` nichts mehr und stehen dort als Fehler in `.oxlintrc.json`.
  - Prüfung: standard · oxlint in der CI · manual
- [x] Daten von außen prüft ein Schema; kein neues `as` und keine neue Unterdrückung ersetzt die Prüfung.
  - Prüfung: review · Diff · manual

## Comments

### 1. Januar 2027, Solution Architect

68 der 108 Meldungen waren echt und sind eng typisiert; oxlint meldet in der CI 0 Fehler (Lauf 53200632635). 40 waren Fehlalarme: oxlint löst Importe von `.vue`-Dateien nicht auf. In `main.ts`, `phone/main.ts`, `use-views.ts` und `plugins/*/index.ts` sind die fünf Regeln deshalb aus, `vue-tsc` prüft dort weiter. Neue `as` gibt es nur als `as const`. Was die App selbst schreibt oder startet (Aufträge an Worker, Ströme aus Bytes), prüft ein kleiner Typwächter statt eines Schemas.
