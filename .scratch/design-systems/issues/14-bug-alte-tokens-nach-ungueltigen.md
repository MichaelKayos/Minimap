---
stage: verify
---

# 14: Bug: Ein laufender Versuch schreibt Tokens, die nicht mehr gelten

**What to build:** Nimmt ein Abgleich einem Designsystem die gültigen Tokens, schreibt ein Versuch, der schon läuft, den alten Block nicht mehr.

**Type:** bug

**Status:** ready-for-agent

Aufgefallen in der CI von PR #334 (11e028c37, Unit-Tests Linux 1/3): `token-blocks.test.ts`, „ungültige Tokens schreiben nichts und lassen niemanden warten (D20)“, fand `--ds-color-brand: #00aa55` statt `#2e86de`. Die Wiederholung war grün, lokal lief der Fall dreimal grün. Ursache durch Lesen vermutet, noch nicht nachgestellt.

## Einstiegspunkte (Stand 6e030ca16)

- `src/main/studio/token-blocks.ts`: `attemptNow` prüft vor dem Schreiben `handoffPending` und ob die Session frei ist, nicht, ob sein Ziel noch gilt
- `tests/unit/main/studio/token-blocks.test.ts`

## Abnahmekriterien

- [x] Ein Test hält den laufenden Versuch gezielt an, nimmt die Tokens weg und lässt die Session frei werden; vor der Änderung ist er rot, danach bleibt die Datei unverändert.
  - Prüfung: standard · Unit-Test ohne Warten auf Zeit · manual
  - Beleg: test · `token-blocks.test.ts` „verlieren die Tokens ihre Gültigkeit, während ein Versuch läuft, schreibt er nicht mehr (14)“ grün in der CI · 08114607d
- [x] Neuere gültige Tokens, die während eines Versuchs kommen, stehen danach in der Datei.
  - Prüfung: standard · Unit-Test · manual
  - Beleg: test · `token-blocks.test.ts` „kommen neuere gültige Tokens, während ein Versuch läuft, stehen danach sie in der Datei (14)“ grün in der CI · 08114607d

## Comments

- 2026-12-24 (PR #348, `08114607d`): `CI grün` (https://github.com/MichaelKayos/Minimap/actions/runs/51477096964), `npm run check:push` und `npm run quality:change` ohne Befund.
