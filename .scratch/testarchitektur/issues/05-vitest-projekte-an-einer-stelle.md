# 05: Liste der schnellen Vitest-Projekte an einer Stelle

**What to build:** Die Projekte, die `check:fast` und `test:watch` ausführen (alle außer `lint`), stehen an einer Stelle; `package.json`, `scripts/lib/parallel-steps.mjs` und ihr Test lesen sie von dort oder werden gegen `vitest.config.ts` geprüft.

**Type:** task

**Status:** needs-triage

## Befund

- `package.json:32` (`test:watch`), `scripts/lib/parallel-steps.mjs:61-72` (`checkFastSteps`) und `tests/unit/scripts/parallel-steps.test.ts:81-104` nennen je dieselben sechs Projekte von Hand; `vitest.config.ts:89` definiert sie.
- `scripts/quality/check-fast.mjs:1` nennt im Kopf nur `node, dom, ssr und clickdummy`; `node-io` und `renderer-node` fehlen.
- Warum es stört: Ein neues Projekt in `vitest.config.ts` läuft in `npm test` und `check` mit, in `check:fast` und `test:watch` aber still nicht. So fiel schon die Beschreibung zurück.

## Abnahmekriterien

- [ ] Ein neues Projekt in `vitest.config.ts` ohne weitere Änderung läuft in `check:fast` und `test:watch` mit, oder ein Test scheitert und nennt die fehlende Stelle.
  - Prüfung: standard · Probe mit einem zusätzlichen Projekt zeigt das Verhalten · manual
- [ ] Der Kopf von `scripts/quality/check-fast.mjs` beschreibt die Projekte richtig oder verweist auf die eine Stelle.
  - Prüfung: standard · Inhalt verglichen · manual

## Comments
