---
stage: verify
---

# 59: Gemeinsame Funktion für die Zustellung genau einmal

**What to build:** Eine reine Funktion in `src/shared` für den Beleg „gleiche ID und gleicher Fingerabdruck ergeben denselben Beleg, sonst Konflikt“, die Inbox, Delegation (#111) und Workflows nutzen, damit die vier Antwortwörter für dieselbe Regel eins werden.

**Type:** task

**Status:** ready-for-agent

[agent-harness/04](../../agent-harness/issues/04-gemeinsame-bausteine.md) (Baustein C) · [Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Abschnitte 1 C und 3 · `src/main/agent-inbox/claim-ledger.ts`, `src/main/sessions/mail-grants.ts`, `src/main/workflows/policy/ledger.ts`

Entscheidung des Nutzers am 2026-12-19: Folgeticket statt PR-Kommentar. Die Regel ist in der Inbox, in #111 und in den Workflows gebaut und in #100 geplant; die Antwortwörter sind No-op/Konflikt, `invalid-input`, `duplicate` und `conflict`. Empfehlung: eine gemeinsame reine Funktion in `src/shared`; die Zustellung an Agenten läuft über den vorhandenen Beitrag `agentDelivery`, kein neuer Port. #111 behält sein Journal für native Sessions, nutzt aber die Funktion. Der Ereignisstrom aus #49 ist ein anderer Baustein ([agent-harness/03](../../agent-harness/issues/03-gemeinsame-laufereignisse.md)). „Claim“ der Zustellung (Lease) und des Budgets (`ledger.claim`) sind andere Dinge und sollten umbenannt werden.

## Abnahmekriterien

- [x] Eine reine Funktion in `src/shared` liefert für (Schlüssel, Fingerabdruck) und den bisherigen Stand denselben Beleg bei gleichem Fingerabdruck, `conflict` bei anderem, und einen neuen Beleg sonst. Ohne Ausnahmen, Grund aus geschlossener Menge.
  - Prüfung: standard · Unit-Test: neu, gleich, verschieden · manual
  - Beleg: test · `delivery-receipt`: neu, gleich, verschieden; CI grün, Lauf 51337730037 · 126997e51
- [x] Die Inbox (`claim-ledger.ts`) nutzt die Funktion statt ihrer eigenen Prüfung; ihr Verhalten bleibt gleich (bestehende Tests grün).
  - Prüfung: review · bestehende Tests der Inbox unverändert · manual
  - Beleg: test · Tests der Inbox unverändert, dazu `claim-ledger.test.ts`; CI grün, Lauf 51337730037 · 126997e51
- [x] Für #111 (`mail-grants.ts`, `mail-journal.ts`) und die Workflows (`ledger.ts`) ist festgehalten, welche Antwortwörter auf die der Funktion abgebildet werden und was bleibt (Schlüssel `[runId, callId]`, `(runId, invocationId, revision)`).
  - Prüfung: review · Tabelle im Ticket · manual
  - Beleg: commit · Tabelle im Ticket · 126997e51
- [x] Die Namen „claim“ für Lease der Zustellung und für das Budget sind verglichen; ein Umbenennungsvorschlag steht im Ticket.
  - Prüfung: standard · Abschnitt im Ticket · manual
  - Beleg: commit · Abschnitt mit Umbenennungsvorschlag im Ticket · 126997e51

## Die gemeinsame Funktion

`deliveryReceipt(key, fingerprint, saved)` in `src/shared/util/delivery-receipt.ts` antwortet mit `{ known }` (derselbe Beleg), `{ fresh }` (neuer Beleg, den der Aufrufer speichert) oder `{ reason: 'conflict' }`. Der bisherige Stand kommt als Nachschlagefunktion, weil jeder Verbraucher ihn anders hält. Lease, Frist, Rechte und Budget gehören nicht dazu.

Die Inbox nutzt sie an ihren beiden Stellen für diese Regel:

| Stelle | Schlüssel | Fingerabdruck | Was danach die Inbox selbst prüft |
|---|---|---|---|
| Zustellung anbieten, `claim-ledger.ts` `offer` | Nachricht und Empfänger | Thread, Prüfsumme der Nachricht, fortgesetzter Auftrag (`resumeOf`) | derselbe Branch (`sameBranch`), sonst `conflict` |
| Befehl wiederholen (`reserve`, `acknowledge`), `claims.ts` `replay` | Prüfsumme aus Akteur und `idempotencyKey` | Prüfsumme des ganzen Befehls | Lease noch dieselbe, sonst `expired`; Ausgang unklar: `uncertain` |

## Abbildung für Delegation (#111) und Workflows

Nur festgehalten, nicht umgebaut.

| Ort | Schlüssel (bleibt) | Fingerabdruck | `fresh` | `known` | `conflict` | Was bleibt |
|---|---|---|---|---|---|---|
| #111, `mail-grants.ts` `send` | `[runId, callId]`, je Freigabe im Speicher (`calls`) | der Auftrag als JSON (`request`) | Rechte und Budget prüfen, annehmen, erst dann in `calls` merken | `{ value: { id } }` mit der ID des ersten Auftrags | `invalid-input` | `permission-required`, `rate-limited`; ein abgelehnter Auftrag wird nicht gemerkt |
| #111, `native-mail.ts` `submit` | ID des Auftrags (`MailJob.id`) | Session, Akteur, Text und Ziele, heute Feld für Feld verglichen | Auftrag anlegen | `ok`, ohne zweiten Auftrag | `invalid-input` | Prüfung auf doppelte Ziele und Kreise |
| #111, `mail-journal.ts` `reconcile` | `commandId` des Turns (`mailTurnId`: Nachricht und Versuch) | keiner | kein Turn gefunden: `unclear` statt neuer Zustellung | Status aus dem Verlauf (`answered`, `failed`, `cancelled`, `running`, …) | entfällt | ganz: Das ist der Abgleich nach der Zustellung, keine Annahme |
| Workflows, `ledger.ts` `conflict` | `(runId, invocationId, revision)` | keiner gespeichert | Budget prüfen, Eintrag buchen | `duplicate`; nach dem eigenen Buchen erlaubt (`claimed` in `policy/index.ts`) | entfällt | `budget`, `denied`, `changed`, `unavailable` |

- `invalid-input` in #111 bedeutet auch andere ungültige Eingaben. Die Abbildung gilt nur in dieser Richtung: `conflict` wird zu `invalid-input`.
- `duplicate` der Workflows ist nicht `conflict`, sondern `known`. Das Ledger hat kein Ergebnis, das es ein zweites Mal liefern könnte; der Monitor macht aus `duplicate` deshalb einen unklaren Ausgang (`unknown`, `monitor/dispatch.ts`). Die Funktion `conflict` in `ledger.ts` heißt also wie ein Grund, den sie nie liefert.

## Die Namen „claim“

| Heute | Bedeutung | Dauer | Ende |
|---|---|---|---|
| Inbox: `reserve` in `claims.ts`, `claimId`, `InboxClaims`, `InboxClaimRow` | **Lease**: Ein Empfänger bearbeitet eine Zustellung | befristet (`expiresAt`), verlängerbar | Abschluss, Fehler oder Ablauf |
| Workflows: `ledger.claim` in `policy/ledger.ts` | **Buchung**: Eine Wirkung wird einmal gegen Rechte und Budget eingetragen | dauerhaft | nie; `measure` trägt den gemessenen Verbrauch nach |
| Ticket: `TicketClaims.claim` in `src/main/ports/ticket-claims.ts`, `ticketClaim` in `src/shared/workflow/ticket-claim.ts` ([workflows/28](../../workflows/issues/28-ein-ticket-anspruch-fuer-autopilot-und-workflow-ausloeser.md)) | **Anspruch**: Höchstens ein automatischer Weg hält ein Ticket | ohne Frist, nur für den Start; danach zählen Lauf und Session | `dispose` |

Vorschlag, hier nicht umgesetzt: „claim“ bleibt allein dem Ticket.

| Heute | Vorschlag |
|---|---|
| `ledger.claim`, Variable und Parameter `claimed` in `policy/index.ts` | `ledger.book`, `booked` |
| `conflict` in `policy/ledger.ts` | `bookingRefusal` |
| `InboxClaims`, `createInboxClaims`, `claims.ts` | `InboxLeases`, `createInboxLeases`, `leases.ts` |
| `InboxClaimRow`, `claim-ledger.ts` | `InboxDeliveryRow`, `delivery-ledger.ts`; die Zeile gibt es schon vor der Lease (`queued`) |

- Unverändert bleiben die gespeicherten Namen (`claimId`, Zustand `claimed`, Journal `claims`) und das MCP-Werkzeug `claim_delivery` mit `claim_id`. Alte Journale und fremde Agenten hängen daran.
- Reihenfolge: zuerst `ledger.claim`, weil es nur zwei Dateien betrifft, die Inbox danach in einem eigenen Ticket.

## Comments

- 2026-12-20, Triage: `ready-for-agent`, als erstes der gemeinsamen Schemas. Regel der Triage für die gemeinsamen Schemas: gebaut wird nur, wo schon mindestens zwei Verbraucher gebaut sind. Hier erfüllt: Die Regel ist in der Inbox (`claim-ledger.ts`), in #111 (`mail-grants.ts`, gemergt) und in den Workflows (`ledger.ts`) gebaut. Die Umbenennung der „claim“ (Kriterium 4) steht nur hier; [workflows/24](../../workflows/issues/24-autopilot-auf-gemeinsamen-ablauf-abbilden.md) verweist darauf, der Ticket-Anspruch selbst ist [workflows/28](../../workflows/issues/28-ein-ticket-anspruch-fuer-autopilot-und-workflow-ausloeser.md).
- 2026-12-23: Gebaut in Welle 1, Prüfung am Ende. Commits 01bec9ba9, 07eabe99b. `deliveryReceipt` in `src/shared/util/delivery-receipt.ts`, genutzt von `offer` (`claim-ledger.ts`) und `replay` (`claims.ts`). Die Workflows bleiben bei ihrer Prüfung, sie speichern keinen Fingerabdruck.
- 2026-12-23, Prüfstand: CI grün, Lauf 51337730037 und `npm run quality:change` (Exit 0) auf 126997e51; bereit zur Prüfung.
