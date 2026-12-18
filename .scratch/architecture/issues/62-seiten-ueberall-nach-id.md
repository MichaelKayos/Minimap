---
stage: verify
---

# 62: Seiten überall nach `page.id`

**Früher:** `technik/119`

**What to build:** An vier Stellen gilt eine Seite noch als dieselbe, wenn es dasselbe Objekt ist. Eine Hülle je Aufruf, wie ein Tauri-Backend sie liefert, würde dort still die Drosselung abschalten, Bereiche liegen lassen und jede Antwort ablehnen.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `window-question.ts:23` (`question?.owner === from`), `ipc/window-scope.ts:77` (WeakMap nach Seite), `ipc/routes/app.ts:25,40` und `logger.ts:110-114` (`rateLimitPer<object>` nach Absender). Die letzten beiden stehen in keinem Ticket.
- Alle vier nach `page.id`; Einträge enden mit dem Bereich des Fensters.
- Den Vorbehalt im Kommentar von `ports/page.ts` („vergleichen noch Objekte“) entfernen.

## Abnahmekriterien

- [x] Test je Stelle: Zwei verschiedene Objekte mit derselben `id` gelten als dieselbe Seite.
- [x] Test: Nach dem Ende des Bereichs hält keine der vier Tabellen einen Eintrag der Seite.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
- 2026-12-09, umgesetzt (Linux; nichts davon auf Windows oder macOS oder per E2E geprüft). Abweichungen vom Entwurf nach 61:
  - `window-question.ts` merkt `ownerId` statt des Objekts; `answer` nimmt `Pick<Page, 'id'>`.
  - `window-scope.ts`: `scopes` ist eine `Map<number, WindowScope>` nach `page.id`; `endScopeOf` entfernt den Eintrag. Eine schon zerstörte Seite bekommt einen beendeten Bereich, aber keinen Eintrag (sonst bliebe er für immer, die `WeakMap` hatte ihn eingesammelt).
  - `rateLimitPer<object>` ist weg (samt Test). Dafür `rateLimitPerPage` in `window-scope.ts`: eine `WindowPart` je Bereich, die Grenze endet also mit dem Bereich. Folge: Nach dem Neuladen der Seite zählt sie von vorn (vorher blieb sie je `WebContents` über das Neuladen bestehen). Eine Schleife, die die Seite selbst neu lädt, bremst die Grenze damit nicht mehr; das Neuladen ist selbst nicht begrenzt. Bewusst hingenommen, weil der Entwurf "Einträge enden mit dem Bereich" verlangt.
  - `logger.reportUiError(limit, report, now)` bekommt die Grenze des Fensters statt des Fensters. Grund: `logger.ts` darf `window-scope.ts` nicht importieren, das importiert `logger.ts` (Zyklus). Die Grenze (20 je Minute) steht jetzt als `UI_ERRORS_PER_WINDOW` in `window-guards.ts` neben `LINKS_PER_WINDOW`; `routes/app.ts` hält beide Grenzen.
  - Der Vorbehalt in `ports/page.ts` ist umformuliert.
  - Tests: `tests/unit/main/ipc/window-scope.test.ts` (Bereich und `rateLimitPerPage`, je zwei Objekte mit derselben `id`, Ende des Bereichs), `quit-question.test.ts` (Frage, Antwort eines anderen Objekts mit derselben `id`), `logger.test.ts` angepasst. Die Tabelle der Bereiche ist privat; "kein Eintrag" ist über das Verhalten geprüft (neuer Bereich, Grenze zählt von vorn, Antwort nach dem Ende wirkungslos), nicht über einen Blick in die `Map`.
- `npm run check` und `npm run quality:change -- --base feature/fundament`: `VITEST_MAX_WORKERS=1 npm run check` grün (Exit 0, Linux; fallow berichtend), `quality:change`: "No issues in 14 changed files". Ein erster Lauf scheiterte an drei Tests (Fakes ohne `id`, Logger-Mock ohne `logError`, ein falscher Test von mir); behoben. Nach dem Rebase auf user-interface/07 (Konflikt in `routes/app.ts`, aufgelöst) beide Läufe wiederholt: grün. E2E, Windows und macOS nicht geprüft.
