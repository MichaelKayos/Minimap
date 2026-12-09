# 46: Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen

**What to build:** Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.4. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.4. **Was:** `mayAttach` wartet nur auf Starts, die noch keine ID zum Anhängen haben, und nur auf Starts in der Umgebung des fragenden Fensters.

## Abnahmekriterien

- [ ] Ein Test: Ein Start in Fenster A wartet auf den Nutzer; Fenster B hängt eine andere Session ohne Verzögerung an. Scheitert vorher.
- [ ] Ein Test hält die Regel fest, für die das Warten da ist (dieselbe Umgebung, Start noch ohne ID).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
