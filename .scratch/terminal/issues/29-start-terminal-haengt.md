# 29: Das Start-Terminal kann für immer hängen

**What to build:** Das Start-Terminal kann für immer hängen.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.7. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Das Start-Terminal kann für immer hängen. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.7. **Was:** Das Start-Terminal läuft durch denselben Lebenszyklus wie jedes Terminal (eigene ID); `terminal-pty.ts` als zweiter Ausführer der Ende-Wirkungen entfällt. Ein Start endet auch bei `lost`.

## Abnahmekriterien

- [ ] Ein Test: Überlebt der Prozess das harte Beenden, endet der Start mit einem Ergebnis; scheitert vorher.
- [ ] Es gibt einen Ausführer der Wirkungen, nicht zwei.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
