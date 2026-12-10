# 53: Rangfolge der Status als vollständige Tabelle

**What to build:** Rangfolge der Status als vollständige Tabelle.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.9, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.5; Review 8.3. **Was:** Eine Tabelle `Record<Status, Rang>` in `src/shared`, vollständig durch den Typ; Sortierung und Filter lesen sie.

## Abnahmekriterien

- [ ] Probe: Ein neuer Status ohne Rang lässt die Typprüfung scheitern.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
