# 04: Ereignisse für Councils und Mail

**What to build:** Klären, ob und mit welchem Wortschatz Councils und die Mail zwischen nativen Sessions Ereignisse des Kerns melden (etwa „Council einberufen“, „Antwort eingegangen“, „Auswertung fertig“), und dafür Tickets anlegen.

**Type:** task

**Status:** needs-triage — Backlog (Q7)

Plan: [spec.md](../spec.md), Q7, Q9. Zustände heute: `src/main/sessions/native-mail.ts`, `mail-delivery.ts`, `mail-queue.ts`, `mail-journal.ts`, `src/shared/sessions/native-draft.ts` (`mail.council`).

## Abnahmekriterien

- [ ] Ein Grilling klärt, welche Zustände von Councils und Mail ein Abonnent braucht, als geschlossene Listen ohne Inhalte (ADR 0027), und ob sie eigene Namen (`council.*`, `mail.*`) oder Felder an `session.*` bekommen.
  - Prüfung: review · Jede Entscheidung als Q-Nummer mit Grund in `spec.md` · manual
- [ ] Je Entscheidung ein Ticket in diesem Bereich mit Kriterien und Prüfung.
  - Prüfung: standard · Tickets im Format von `docs/agents/issue-tracker.md` · manual

## Comments
