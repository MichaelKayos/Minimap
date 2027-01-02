# 43: `noImplicitReturns` überall, `noImplicitAny` in E2E und Skripten

**What to build:** Die letzten lockeren Compiler-Schalter sind streng. TypeScript kennt keine Warnungen, darum geht das nur je Schalter in einem Zug.

**Type:** task

**Status:** needs-triage

Stand 1. Januar 2027: `noImplicitReturns` 151 Fehler im Projekt node und 77 in web, teils dieselben Dateien. `noImplicitAny` rund 1900 Fehler in E2E und 1500 in Skripten, meist fehlende Parametertypen in JSDoc.

## Abnahmekriterien

- [ ] `noImplicitReturns` steht in `tsconfig.base.json`, die Typprüfung ist grün.
  - Prüfung: standard · Typprüfung in der CI · manual
- [ ] Für `noImplicitAny` in E2E und Skripten ist entschieden, ob der Aufwand lohnt; wenn ja, ist der Schalter an.
  - Prüfung: review · Entscheidung im Ticket · manual

## Comments
