# 117: Fake-Transport: typisiert und geprüft gegen den Vertrag

**What to build:** `tests/support/fake-transport.ts` hält Handler als `Map<string, (input: unknown) => unknown>`: Ein unbekannter Kanal ergibt `undefined`, Eingaben werden nicht geprüft. Er ist der Platzhalter für ein zweites Backend und ist dem Vertrag schon einmal davongelaufen. Er nimmt künftig Vertragseinträge statt Kanalnamen.

**Type:** task

**Blocked by:** 100

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Helfer `answer(entry, fn)` und `emit(entry, value)` mit den Typen aus dem Eintrag; `tests/web/sample-data.ts:106-129` nutzt sie statt roher Kanalnamen.
- Ein Kanal, den der Vertrag nicht kennt, wirft. Eingaben werden mit `entry.input` geprüft und so abgewiesen wie im Router.
- `structuredClone` in beide Richtungen, damit Tests keine Objektidentität über die Grenze tragen.
- Sobald Ausgaben und Ereignisse Schemas haben (eigenes Ticket), prüft der Fake auch sie.
- `tests/unit/fake-api.ts` baut darauf auf; die drei Ereignisse außerhalb von `contract` (`fake-api.ts:99-107`) entfallen mit dem Aufräumen des Vertrags.

## Abnahmekriterien

- [ ] Typfehler bei `answer(contract.app.claudeStatus, () => ({ ok: true }))` (Typtest).
- [ ] Test: Ein unbekannter Kanal wirft; eine ungültige Eingabe wird abgewiesen.
- [ ] `tests/web/sample-data.ts` enthält keinen Kanalnamen als Text.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
