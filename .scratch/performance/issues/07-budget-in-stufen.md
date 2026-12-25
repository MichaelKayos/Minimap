---
stage: verify
---

# 07: Budget des Einstiegs in Stufen führen

**What to build:** Der Wert in `scripts/quality/entry-budget.json` ist immer ein Vielfaches von 25.000. Wer die Grenze überschreitet, bekommt die nächste passende Stufe genannt und trägt genau sie ein.

**Type:** task

**Status:** ready-for-agent

Plan: [Einstieg der Oberfläche verkleinern](../specs/einstieg-verkleinern.md) · Entscheidungen 2

**Anforderungen:** A4

## Entwurf

- `scripts/lib/entry-budget.mjs`: Stufe berechnen, Meldung um den neuen Wert ergänzen, einen Wert neben einer Stufe als Verstoß melden.
- Der heutige Wert 903.000 wird 925.000. Ticket 12 senkt ihn wieder.

## Abnahmekriterien

- [x] Über der Grenze nennt `npm run budget` den Wert, der einzutragen ist, und dieser reicht für die gemessene Größe
  - Prüfung: standard · Test mit Größen knapp über und weit über der Grenze · `tests/unit/scripts/entry-budget.test.ts`
  - Beleg: test · `tests/unit/scripts/entry-budget.test.ts` bestanden · 9477f9015
- [x] Ein Wert, der kein Vielfaches von 25.000 ist, lässt `npm run budget` scheitern
  - Prüfung: standard · Test · `tests/unit/scripts/entry-budget.test.ts`
  - Beleg: test · `tests/unit/scripts/entry-budget.test.ts` bestanden · 9477f9015
- [x] Zwei verschiedene Messwerte innerhalb derselben Stufe führen zum selben Eintrag
  - Prüfung: standard · Test · `tests/unit/scripts/entry-budget.test.ts`
  - Beleg: test · `tests/unit/scripts/entry-budget.test.ts` bestanden · 9477f9015

## Comments

- 2026-12-24, umgesetzt (`40c1fef2a`). Die drei Kriterien deckt `tests/unit/scripts/entry-budget.test.ts` ab (18 bestanden). Abgehakt wird erst nach `Entwurf grün`.
- 2026-12-24, `npm run check:fast -- origin/main` endete mit Exit 1: `ueberblick.test.ts` und `studio-design-systems-delete.test.ts` rissen bei voll belastetem Rechner die Frist von 5 s (`Test timed out in 5000ms`). Einzeln wiederholt bestanden, `ueberblick.test.ts` erst mit 60 s Frist. `quality:change` ohne neuen Befund, `check:push` im zweiten Lauf grün.
- E2E lokal nicht gestartet: Die Änderung betrifft kein Verhalten der App, die CI fährt die betroffenen Teile.
- 2026-12-25, `Entwurf grün` auf `9477f9015`.
