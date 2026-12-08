# 64: fallow: `runCase` vereinfachen, Migrationsskripte einordnen

**What to build:** Vier der neun kritischen fallow-Befunde liegen nicht in der App: `runCase` in `tests/pty/conformance.ts` (zyklomatisch 28, kognitiv 25) und drei Funktionen in `scripts/scratch-migration/`. Sie verdecken die Befunde, die zählen.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../technik/specs/fundament.md), Welle 1.

## Entwurf

- `tests/pty/conformance.ts:68`: `runCase` je Art des Falls in eine eigene Funktion teilen.
- `scripts/scratch-migration/{mapping,move,rewrite}.mjs`: Laut `docs/agents/scratch-migration/README.md` lassen sich die Skripte nach der Umstellung nicht erneut ausführen. Prüfen, ob etwas sie noch braucht (`areas.mjs` ist laut `.fallowrc.jsonc` eine Bibliothek). Wenn nicht: löschen und die Einträge in `.fallowrc.jsonc` entfernen. Wenn doch: unter `health.ignore` mit Begründung.

## Abnahmekriterien

- [ ] `tests/pty/conformance.ts` hat keinen fallow-Befund mehr.
- [ ] `scripts/scratch-migration/` hat keinen fallow-Befund mehr; was mit den Skripten geschah, steht unter `## Comments`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
