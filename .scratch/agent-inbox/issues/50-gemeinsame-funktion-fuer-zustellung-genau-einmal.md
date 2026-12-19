# 50: Gemeinsame Funktion für die Zustellung genau einmal

**What to build:** Eine reine Funktion in `src/shared` für den Beleg „gleiche ID und gleicher Fingerabdruck ergeben denselben Beleg, sonst Konflikt“, die Inbox, Delegation (#111) und Workflows nutzen, damit die vier Antwortwörter für dieselbe Regel eins werden.

**Type:** task

**Status:** needs-triage

[agent-harness/04](../../agent-harness/issues/04-gemeinsame-bausteine.md) (Baustein C) · [Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Abschnitte 1 C und 3 · `src/main/agent-inbox/claim-ledger.ts`, `src/main/sessions/mail-grants.ts`, `src/main/workflows/policy/ledger.ts`

Entscheidung des Nutzers am 2026-12-19: Folgeticket statt PR-Kommentar. Die Regel ist in der Inbox, in #111 und in den Workflows gebaut und in #100 geplant; die Antwortwörter sind No-op/Konflikt, `invalid-input`, `duplicate` und `conflict`. Empfehlung: eine gemeinsame reine Funktion in `src/shared`; die Zustellung an Agenten läuft über den vorhandenen Beitrag `agentDelivery`, kein neuer Port. #111 behält sein Journal für native Sessions, nutzt aber die Funktion. Der Ereignisstrom aus #49 ist ein anderer Baustein ([agent-harness/03](../../agent-harness/issues/03-gemeinsame-laufereignisse.md)). „Claim“ der Zustellung (Lease) und des Budgets (`ledger.claim`) sind andere Dinge und sollten umbenannt werden.

## Abnahmekriterien

- [ ] Eine reine Funktion in `src/shared` liefert für (Schlüssel, Fingerabdruck) und den bisherigen Stand denselben Beleg bei gleichem Fingerabdruck, `conflict` bei anderem, und einen neuen Beleg sonst. Ohne Ausnahmen, Grund aus geschlossener Menge.
  - Prüfung: standard · Unit-Test: neu, gleich, verschieden · manual
- [ ] Die Inbox (`claim-ledger.ts`) nutzt die Funktion statt ihrer eigenen Prüfung; ihr Verhalten bleibt gleich (bestehende Tests grün).
  - Prüfung: review · bestehende Tests der Inbox unverändert · manual
- [ ] Für #111 (`mail-grants.ts`, `mail-journal.ts`) und die Workflows (`ledger.ts`) ist festgehalten, welche Antwortwörter auf die der Funktion abgebildet werden und was bleibt (Schlüssel `[runId, callId]`, `(runId, invocationId, revision)`).
  - Prüfung: review · Tabelle im Ticket · manual
- [ ] Die Namen „claim“ für Lease der Zustellung und für das Budget sind verglichen; ein Umbenennungsvorschlag steht im Ticket.
  - Prüfung: standard · Abschnitt im Ticket · manual

## Comments
