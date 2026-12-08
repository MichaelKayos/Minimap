# 65: Lint-Ratsche: `electron` nur in `app/` und `adapters/electron/`

**What to build:** Eine ESLint-Regel erlaubt den Import von `electron` im Hauptprozess nur unter `src/main/app/**` und `src/main/adapters/electron/**`. Die Dateien, die es heute anders halten, stehen als Ausnahmen in `eslint-suppressions.json`; die Liste schrumpft mit jedem weiteren Ticket.

**Type:** task

**Blocked by:** 50, 51, 68

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B2. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `no-restricted-imports` für `electron` in `src/main/**`, ohne `app/**`, `adapters/electron/**` und Tests.
- Die Ausnahmen werden erzeugt, nicht von Hand geschrieben; der Befehl dazu steht in `docs/` neben den übrigen Lint-Hinweisen.
- Dateien, die `electron` nur für Typen importieren und nach Ticket 66 und 68 schon frei sind, stehen nicht in der Liste.

## Dateien

- `eslint.config.js`
- `eslint-suppressions.json`
- `tests/lint/grenzen.test.ts`

## Risiken

- `technik/08` (ready-for-human) beschreibt die geprüften Grenzen; dieses Ticket erweitert sie.

## Abnahmekriterien

- [ ] Ein neuer Import von `electron` in einer Datei außerhalb der erlaubten Ordner scheitert im Lint, mit Test.
- [ ] Die Zahl der Ausnahmen steht unter „Comments“.
- [ ] `npm run check` grün.

## Comments
