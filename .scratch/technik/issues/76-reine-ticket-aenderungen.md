# 76: Reine Ticket-Änderungen

**What to build:** Was eine Änderung an einem Ticket bewirkt, entscheidet eine reine Funktion in `src/shared/workflow`. `workflow/write.ts` holt nur noch die nötigen Fakten und schreibt.

**Type:** task

**Blocked by:** 57

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D2. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `factsNeeded(change): { reference?: string; board?: true; sunset?: true }`: welche Fakten eine Änderung braucht. Das hängt nur an der Art der Änderung und ihrem Pfad; es gibt keine Schleife „lesen nach dem Entscheiden“.
- `applyTicketChange(ticket, text, change, facts: { reference?: string | null; boardTickets?: readonly Ticket[]; featureSunset?: boolean }, config, language): { text: string } | { refused: RefusalReason }`.
- Aus `write.ts`: die Handler :202-218 und `applyChange` :220; Fakten heute aus `checkReference` (:94-110, :157-165), `readWorkflow` (:173-178) und `isFeatureSunset` (:112-115, :183). `newTicketText` (:369) ist schon rein und zieht mit.
- Die Wiederholung bei `changed` (`SUNSET_TRIES` :635, `rewrite` :738) bleibt in der Hülle. `today()` (:677) wird ein Parameter.

## Dateien

- `src/shared/workflow/apply-change.ts` (neu, + Test, + Fixtures)
- `src/main/workflow/write.ts` (+ Test)

## Risiken

- `codebase-quality/14` (Prüfspalte) hat `applyChange` schon zerlegt, `codebase-quality/19` (ready-for-agent) plant Tests dafür: abgleichen.

## Abnahmekriterien

- [ ] Fixtures `src/shared/workflow/fixtures/changes/*.json` (Ticket-Text, Änderung, Fakten → Text oder Ablehnung) für alle 15 Arten von Änderungen; der Test liest sie.
- [ ] `write.ts` enthält keine Entscheidung mehr über den Inhalt eines Tickets, nur Fakten holen, die reine Funktion rufen, schreiben.
- [ ] Die vorhandenen Tests zu `write.ts` laufen weiter.
- [ ] `npm run check` grün.

## Comments
