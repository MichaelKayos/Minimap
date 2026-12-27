---
stage: verify
---
# 41: Fenster-Register nach `Page`, Routen auf `Page`

**Früher:** `technik/75`

**What to build:** `windows.ts` beantwortet alle Fragen zu Fenstern über `Page`. Routen, Menüs und Hinweise nutzen nur noch dieses Register; `WebContents` und `BrowserWindow` kommen danach nur noch in wenigen Dateien der Fensterhülle vor.

**Type:** task

**Blocked by:** 31, 34, 40

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `windows.ts` exportiert `environmentOf(page)`, `focusedPage()`, `focusPage(page)`, `windowRefOf(page)` und `environmentPages()` (ersetzt `environmentWindowContents`).
- Darauf umstellen: Routen `sessions`, `terminal`, `window`, `workflow`, `new-session`, `clipboard`, `environments`; `window-notice.ts`, `session-menu.ts`, `explorer/context-menu.ts`, `explorer/open-entry.ts`, `open-environment.ts` (`origin: Page | null`), `quit.ts`, `quit-question.ts`, `menu.ts`, `sessions/index.ts`.
- Zuletzt `AppRouter = Router<{ sender: Page }>` in `ipc/sender.ts`.
- In zwei Schritten mit je eigenem Commit: erst die Routen, dann der Rest.

## Dateien

- `src/main/windows.ts`, `src/main/ipc/sender.ts`, `src/main/ipc/routes/*`
- die genannten Module und ihre Tests
- `eslint-suppressions.json` (schrumpft)

## Risiken

- Viele Dateien; Tests auf `tests/unit/fake-window.ts` aufbauen.
- Fokus dient an zwei Stellen als Berechtigung (`routes/clipboard.ts:12`, Menü): Verhalten unverändert lassen.

## Abnahmekriterien

- [x] `WebContents` und `BrowserWindow` kommen als Typ oder Wert nur noch in `windows.ts`, `ipc/sender.ts`, `attention-window.ts`, `window-state-store.ts` und unter `app/` vor; die Liste der Ausnahmen aus Ticket 31 ist entsprechend kürzer.
- [x] Unit-Tests für das Register: Umgebung einer Seite, Seite mit Fokus, Seiten einer Umgebung.
- [x] `npm run check` grün.

## Comments

- Zwei Commits wie im Entwurf: Schritt 1 baut das Register in `windows.ts` und stellt die Routen um (die alten Namen `environmentWindowContents`, `startWindowContents`, `focusWindowOf` blieben dafür als Übergang stehen); Schritt 2 stellt den Rest um, entfernt die alten Namen und dreht zuletzt `AppRouter` auf `Router<{ sender: Page }>`. Die Ticketdatei steht im zweiten Commit.
- Register in `windows.ts`: `environmentOf(page)` (nach der `id`, wie 40), `focusedPage()`, `focusPage(page)`, `windowRefOf(page)`, `environmentPages()`, dazu über den Entwurf hinaus `startPage()` (ersetzt `startWindowContents`), `pageOfWindow(window)` (für die Klicks im App-Menü, die ein `BaseWindow` liefern), `openWindows()` (Fortschritt beim Beenden in `quit.ts`) und `appPages(): Page[]`. `showEnvironmentWindow` gibt zusätzlich `page` zurück.
- `windowRefOf` gibt ein `WindowRef` zurück, einen Typ-Alias für Electrons `BaseWindow`. Menüs (`Menu.popup`), Dialoge (`showMessage`, `dialog.showOpenDialog`), `close()` und der Fortschritt brauchen ein Fenster; ohne `WindowHost` (bewusst nicht jetzt) bleibt das `BaseWindow`. Das Kriterium nennt nur `WebContents` und `BrowserWindow`; `BaseWindow` steht weiter in `menu.ts`, `menu-template.ts`, `message-box.ts` und `attention-window.ts`.
- `attention-window.ts`: `showAttention` nimmt `BaseWindow` statt `BrowserWindow` (nur Typ), weil `sessions/index.ts` das Fenster über `windowRefOf` bekommt.
- `window-notice.ts`: `showNotice` nimmt nur noch eine Seite. Wo vorher ein Fenster hineinging (`menu.ts`, `open-environment.ts`, `explorer/context-menu.ts`), geht jetzt seine Seite hinein; ist sie zerstört, kommt wie bisher der Dialog.
- `quit-question.ts`: `questionWindow` heißt `questionPage` und arbeitet auf Seiten (`focusedPage()`, `appPages()`); die Reihenfolge Fokus, Umgebung, Rest und die Bereitschaftsprüfung sind gleich.
- `open-environment.ts`: `origin: Page | null`; der Vergleich „eigenes Fenster“ und die Sperre der Ordnerauswahl laufen über die `id` der Seite.
- `routes/clipboard.ts`: der Fokus als Berechtigung vergleicht `focusedPage()?.id === sender.id`; sonst unverändert. Im App-Menü bleibt `focusedIsEnvironment` gleich (`environmentOf(focusedPage())`).
- Kleine Abweichung: `environmentOf` überspringt ein zerstörtes Fenster, das noch im Register steht (zwischen `destroy` und `closed`); vorher hätte es die Umgebung genannt. Aufrufer prüfen die Seite ohnehin auf `isDestroyed`.
- Außerhalb der Liste angepasst: `routes/app.ts` (`focusPage`), `routes/setup.ts` und `routes/workflow.ts` (je eine Zeile pro Schleife: `environmentPages()` statt `environmentWindowContents()`, sonst nichts).
- `eslint-suppressions.json`: 20 statt 25 Einträge nach 40 (33 vor 74). Frei geworden: `ipc/routes/environments.ts`, `new-session.ts`, `sessions.ts`, `terminal.ts`, `window.ts`, `quit-question.ts`, `sessions/index.ts`, `window-notice.ts`. Die übrigen Dateien der Liste importieren `electron` weiter für `Menu`, `shell`, `clipboard`, `dialog` oder `app` (47 und später).
- Neuer Test in `tests/lint/grenzen.test.ts`: `WebContents` und `BrowserWindow` stehen außerhalb von Kommentaren nur in `windows.ts`, `ipc/sender.ts`, `attention-window.ts`, `window-state-store.ts` und unter `app/`. Die freien Dateien stehen in der Liste der Dateien ohne Ausnahme.
- Nicht geprüft: E2E (mehrere Fenster, Startseite und Umgebung, Schließen und Neuladen, Terminal „woanders“, Beenden und Stopp-Rückfrage, Verlassen-Rückfrage, Menüs und Zwischenablage); nur Unit-Tests gelaufen.
