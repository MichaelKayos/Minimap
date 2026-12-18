---
stage: verify
---
# 40: Besitz von Terminals und Sessions nach `page.id`

**Früher:** `technik/74`

**What to build:** Die Module, die einem Fenster ein Terminal oder eine Session zuordnen, nehmen `Page` und vergleichen `owner.id === asking.id` statt der Objekte. Damit bleibt jeder Anspruch richtig, auch wenn ein Host später je Aufruf ein neues Objekt für dieselbe Seite baut.

**Type:** task

**Blocked by:** 32, 35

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

- [x] Test: Zwei `Page`-Objekte mit derselben `id` gelten als ein Besitzer.
- [x] Die fünf Dateien importieren `electron` nicht mehr.
- [x] `npm run check` grün.

## Comments

- Die fünf Dateien nehmen `Page` und vergleichen `owner.id === asking.id`. Gespeichert wird weiter das übergebene Objekt (für `publish` und `isDestroyed`), verglichen nur die `id`. Maps und Sets mit der Seite als Schlüssel gab es in den fünf Dateien nicht (`pending` in `new-session.ts` hat das Versprechen als Schlüssel, `screenRequests` die Nummer, `running` schon `${owner.id}:${requestId}`).
- Tests „zwei Objekte mit derselben id“ in `terminals.test.ts`, `resume.test.ts`, `new-session.test.ts`, `start-terminal.test.ts`. Die Attrappen der Seiten in diesen Tests und in `ipc/routes/terminal.test.ts` haben jetzt je eine eigene `id`; ohne sie wären alle Attrappen ein Besitzer.
- Außerhalb der fünf Dateien, nötig zum Übersetzen: `window-notice.ts` (`showNotice` nimmt `BrowserWindow | Page` statt `BrowserWindow | WebContents`), `windows.ts` (`focusWindowOf` nimmt `Pick<Page, 'id'>` und sucht das Fenster über `getAllWindows()` nach `webContents.id` statt `BrowserWindow.fromWebContents`; Ticket 41 benennt sie um), `ipc/routes/terminal.ts` (die drei Besitzvergleiche mit `terminalOwner` nach `id`).
- `webContents.id` ist laut Electron eindeutig unter allen `WebContents` der App und wird nicht wiederverwendet. Aufgeräumt wird wie bisher über den Fenster-Bereich (`terminalsOfWindow`, `claimsOfWindow`, `reservedOfWindow`); `scopeOf` bleibt nach dem Objekt, wie im Entwurf. Beim Neuladen bleiben Objekt und `id` gleich, der Bereich endet bei `did-navigate` wie bisher: Verhalten unverändert.
- Noch nach Objekt verglichen, außerhalb dieses Tickets: `window-question.ts:23` (`question?.owner === from`, Fragen) und `scopeOf` (`ipc/window-scope.ts`, WeakMap nach Objekt). Eine Hülle je Aufruf ist damit erst sicher, wenn auch diese umgestellt sind.
- `eslint-suppressions.json`: die fünf Dateien entfernt (`--prune-suppressions`); `tests/lint/grenzen.test.ts` führt sie in der Liste der freien Dateien.
- Nicht geprüft: E2E (Anhängen und Übernehmen, Fortsetzen in einem zweiten Fenster); nur Unit-Tests gelaufen.
