# 119: Seiten überall nach `page.id`

**What to build:** An vier Stellen gilt eine Seite noch als dieselbe, wenn es dasselbe Objekt ist. Eine Hülle je Aufruf, wie ein Tauri-Backend sie liefert, würde dort still die Drosselung abschalten, Bereiche liegen lassen und jede Antwort ablehnen.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `window-question.ts:23` (`question?.owner === from`), `ipc/window-scope.ts:77` (WeakMap nach Seite), `ipc/routes/app.ts:25,40` und `logger.ts:110-114` (`rateLimitPer<object>` nach Absender). Die letzten beiden stehen in keinem Ticket.
- Alle vier nach `page.id`; Einträge enden mit dem Bereich des Fensters.
- Den Vorbehalt im Kommentar von `ports/page.ts` („vergleichen noch Objekte“) entfernen.

## Abnahmekriterien

- [ ] Test je Stelle: Zwei verschiedene Objekte mit derselben `id` gelten als dieselbe Seite.
- [ ] Test: Nach dem Ende des Bereichs hält keine der vier Tabellen einen Eintrag der Seite.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
