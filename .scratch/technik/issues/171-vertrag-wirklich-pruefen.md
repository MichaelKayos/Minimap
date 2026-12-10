# 171: Der Vertrag wird in Tests und E2E wirklich geprüft

**What to build:** Der Vertrag wird in Tests und E2E wirklich geprüft.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.9, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.4. **Was:** Ein `routeHarness` unter `tests/support/` auf dem echten Router mit `call(entry, input, sender)`, der bei einer Ausgabe außerhalb des Schemas wirft; die sechs selbstgebauten Router entfallen. `checkOutgoing` bekommt eine Art: wirft in Vitest, protokolliert im Entwicklungs-Build, ist im E2E-Build an, und eine protokollierte Abweichung lässt den E2E-Lauf scheitern. `FakeApi.answer(entry, fn)` prüft Antworten gegen das Schema. Eine Lint-Regel verbietet `vi.mock` für `app/api` (die Vitest-Konfiguration tauscht es schon).

## Abnahmekriterien

- [ ] Probe: Eine Route gibt absichtlich ein falsches Feld zurück; Unit-Test und E2E scheitern. Probe verworfen, Ergebnis im Ticket.
- [ ] `vi.mock` für `app/api`: von 38 auf 0.
- [ ] Der Test, der „trotzdem senden“ festhält, beschreibt nur noch den ausgelieferten Build.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
