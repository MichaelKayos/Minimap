# 47: Die Status-Abfrage ruht nie

**What to build:** Die Status-Abfrage ruht nie.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.11. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.7 und 8.3. **Was:** `claude agents --json` läuft seltener, wenn kein Fenster den Fokus hat und sich nichts geändert hat, und sofort bei einem Ereignis der Transkript- oder Job-Dateien. Die Regel ist eine reine Funktion in `src/shared`.

## Abnahmekriterien

- [ ] Ein Leistungsvertrag (zählt Aufrufe mit falscher Uhr, misst keine Zeit): Aufrufe je Minute mit Fokus, ohne Fokus, nach einem Ereignis.
- [ ] Die Zeit bis zur Anzeige eines Statuswechsels im fokussierten Fenster ist nicht länger als heute (Messung mit dem vorhandenen Zeitmaß `claude.agents`).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
