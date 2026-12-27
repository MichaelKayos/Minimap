# 83: Auslöser auf Ticket-Ereignisse beanspruchen ihr Ticket

**What to build:** Startet ein Workflow durch ein Ereignis `ticket.*`, beansprucht er das Ticket aus dessen Nutzlast. Heute gilt der Anspruch nur für Auslöser der Art `ticket`; ein Autopilot-Lauf und ein Workflow können so am selben Ticket arbeiten.

**Type:** task

**Blocked by:** —

**Status:** needs-triage

[28 · Ein Ticket-Anspruch](28-ein-ticket-anspruch-fuer-autopilot-und-workflow-ausloeser.md) · `src/main/ports/ticket-claims.ts` · `src/main/workflows/triggers/ticket-runs.ts` (`ticketOf`)

Abgeleitet aus der Grenze, die 28 beim Bau festgehalten hat. Keine Entscheidung des Nutzers.

## Abnahmekriterien

- [ ] Ein Auslöser auf `ticket.created`, `ticket.moved`, `ticket.changed` oder `ticket.review-changed` beansprucht vor dem Start das Ticket der Nutzlast über `TicketClaims`. Nennt das Ereignis kein Ticket, startet er ohne Anspruch.
  - Prüfung: standard · Unit-Test je Ereignis, mit und ohne Ticket · manual
- [ ] Hält der Autopilot oder ein anderer Lauf das Ticket, startet der Workflow nicht, und der Grund steht wie bei Auslösern der Art `ticket` da.
  - Prüfung: review · Test mit gehaltenem Ticket in beide Richtungen · manual
- [ ] Der Anspruch übersteht einen Neustart: Das Laufjournal nennt das Ticket auch für diese Läufe.
  - Prüfung: review · Test von `ticketInJournal` mit einem Lauf aus einem Ereignis · manual

## Hinweis für PR #333

Ticket 74 dort verlangt höchstens einen schreibenden Lauf je Pull Request. Das ist dieselbe Regel für ein anderes Ziel. Vorschlag: den Anschluss `src/main/ports/ticket-claims.ts` dafür erweitern, statt einen zweiten daneben zu bauen.

## Comments
