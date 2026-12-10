# 54: Das Board liest gezielt; Schreiber bekommen den Stand

**What to build:** Das Board liest gezielt; Schreiber bekommen den Stand.

**Type:** task

**Blocked by:** [technik/166](../../technik/issues/166-update-als-ein-schreibweg.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.2, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.1. **Was:** Geparste Tickets werden nach dem Stempel aus `stat` gehalten; ein Ordner wird je Auflistung einmal aufgelöst; Schreiber bekommen den Stand, der schon im Speicher liegt, statt das Board neu zu lesen. Der Vergleich der Stände läuft nicht mehr über `JSON.stringify` des ganzen Boards.

## Abnahmekriterien

- [ ] Ein Leistungsvertrag zählt Aufrufe am Port: erstes Lesen von 400 Tickets, erneutes Lesen nach einer Änderung an einem Ticket (Ziel: Aufrufe proportional zur Änderung), ein Schreiben.
- [ ] Die Zahlen vorher und nachher stehen im Ticket.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
