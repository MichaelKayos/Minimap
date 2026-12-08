# 74: Besitz von Terminals und Sessions nach `page.id`

**What to build:** Die Module, die einem Fenster ein Terminal oder eine Session zuordnen, nehmen `Page` und vergleichen `owner.id === asking.id` statt der Objekte. Damit bleibt jeder Anspruch richtig, auch wenn ein Host später je Aufruf ein neues Objekt für dieselbe Seite baut.

**Type:** task

**Blocked by:** 66, 69

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `terminals.ts` (`Attachment.owner`, `attaching`, `screenRequests.owner`, `terminalsOfWindow`), `start-terminal.ts` (Schlüssel `${owner.id}:${requestId}`), `resume.ts`, `new-session.ts`, `stop-from-window.ts`.
- Maps und Sets mit dem Objekt als Schlüssel werden auf die `id` umgestellt; der Bereich aus `scopeOf(page)` bleibt, wie er ist.

## Dateien

- die fünf Dateien und ihre Tests

## Risiken

- E2E: Anhängen und Übernehmen, Fortsetzen in einem zweiten Fenster.

## Abnahmekriterien

- [ ] Test: Zwei `Page`-Objekte mit derselben `id` gelten als ein Besitzer.
- [ ] Die fünf Dateien importieren `electron` nicht mehr.
- [ ] `npm run check` grün.

## Comments
