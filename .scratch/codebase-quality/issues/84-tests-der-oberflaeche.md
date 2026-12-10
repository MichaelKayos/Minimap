# 84: Tests der Oberfläche: ein Stil, gemeinsame Bausteine

**What to build:** Tests der Oberfläche: ein Stil, gemeinsame Bausteine.

**Type:** task

**Blocked by:** [technik/178](../../technik/issues/178-navigation-an-einer-stelle.md), [app-rahmen/52](../../app-rahmen/issues/52-overlays-und-eine-rueckfrage.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.10, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.11 (ohne den Alias, der in 3.9 kommt); Review 6, 7. **Was:** Keine neue `.ssr.test.ts` (Lint); eine vorhandene wird auf `mountWithApp` umgestellt, wenn ein Paket ihre Komponente ändert. Bausteine für Session und Ticket in `tests/unit/builders.ts` statt der lokalen; `squeeze`/`sortClasses` einmal. Eigene Tests für `stores/dialogs`, `leave-guards`, `use-overlay`, `use-popup-menu`, `use-view-history`, soweit 4.3 und 4.7 sie nicht schon liefern.

## Abnahmekriterien

- [ ] Die Zahl der `.ssr.test.ts` steht mit Datum im Ticket (heute 31) und kann nur fallen (Lint).
- [ ] Lokale Bausteine für Session und Ticket: Zahl vorher und nachher im Ticket.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
