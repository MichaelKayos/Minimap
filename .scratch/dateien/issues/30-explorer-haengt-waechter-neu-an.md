# 30: Der Explorer hängt Wächter bei jeder Meldung neu an

**What to build:** Der Explorer hängt Wächter bei jeder Meldung neu an.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.10. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Der Explorer hängt Wächter bei jeder Meldung neu an. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.7 (*Wirkung inferred*). **Was:** Zuerst zählen (Test mit gezähltem Wächter), dann nur neu anhängen, wenn sich die Identität des Ordners geändert hat, und über den Sammler.

## Abnahmekriterien

- [ ] Ein Test zählt: 100 Meldungen unter einem aufgeklappten Ordner führen zu höchstens einem neuen Anhängen. Scheitert vorher oder das Ticket endet mit „nicht nachstellbar“.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
