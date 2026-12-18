---
stage: verify
---
# 53: Rangfolge der Status als vollständige Tabelle

**What to build:** Rangfolge der Status als vollständige Tabelle.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.9, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.5; Review 8.3. **Was:** Eine Tabelle `Record<Status, Rang>` in `src/shared`, vollständig durch den Typ; Sortierung und Filter lesen sie.

## Abnahmekriterien

- [x] Probe: Ein neuer Status ohne Rang lässt die Typprüfung scheitern.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, umgesetzt (Variante A, Verhalten unverändert). Die Tabelle `sessionRank: Record<SessionStatus, number>` steht in `src/shared/session.ts`. Sie lesen `overviewFrom` (`src/shared/sessions/session-list.ts`), `urgency` (`src/shared/workflow/board.ts`), `rasterRank` (`src/renderer/src/sessions/raster-tiles.ts`, damit auch der Store) und `statusOrder` im Umschalter (`src/renderer/src/sessions/session-switcher.ts`). Der Filter in `status-filter.ts` zählt nur über `sessionStatuses` und ordnet nicht; er blieb. Test: `tests/unit/shared/session.test.ts` (Reihenfolge, eigener Rang je Status).
- Probe des Kriteriums: `'paused'` zu `sessionStatuses` hinzugefügt, ohne Rang. `tsc` meldete: `src/shared/session.ts(15,14): error TS2741: Property 'paused' is missing in type '{ 'needs-you': number; free: number; running: number; ended: number; }' but required in type 'Record<"needs-you" | "free" | "running" | "ended" | "paused", number>'.` Die Änderung ist zurückgenommen; `npm run typecheck` ist wieder ohne Fehler. Kriterium nicht abgehakt.
- **Offene Frage für den Menschen:** Wo soll „Status unbekannt“ (kein Status, im Board `'none'`) stehen? Heute uneinheitlich, bewusst unverändert: Raster und Store (`rasterRank`) stellen ihn vor `ended` (laut Kommentar gewollt), Umschalter und Board (`urgency`) stellen ihn hinter `ended`. Jede Stelle nennt ihre Regel im Kommentar. Eine gemeinsame Regel würde das Verhalten an einer Stelle ändern.
- 2026-12-10, Koordinator, Abschluss Welle 5: Kriterium erfüllt. Offen fürs Gespräch: wo „Status unbekannt“ einheitlich steht. In die Prüfspalte.
