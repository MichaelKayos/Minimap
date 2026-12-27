# 61: Fenster-Register als Port; `WindowRef` aus den Funktionen

**Früher:** `technik/118`

**What to build:** `type WindowRef = BaseWindow` in `windows.ts` reicht Electron-Fenster an Dateien, die `electron` nicht importieren; die Ratsche aus `31` zählt sie nicht. Rund 37 von 160 Dateien des Hauptprozesses laden Electron so über `windows.ts`. Ein schmaler Port gibt nur `Page` und JSON heraus.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `WindowRef` (`windows.ts:174`) erreicht `sessions/index.ts:276` (weiter zu `attention-window.ts`), `session-menu.ts:17`, `explorer/context-menu.ts:25`, `open-environment.ts:119`, `quit.ts:40-46`, `menu.ts` und `menu-template.ts:16-42`; `title-bar.ts:49,54` tippt `webContents` strukturell.
- Port `WindowRegistry` in `src/main/ports/`: `environmentOf(page)`, `focusedPage()`, `focusPage(pageId)`, `environmentPages(environment)`, `startPage()`, `closePage(pageId)`, `setProgress(pageId, …)`, `showAttention(pageId, …)`. Schmaler als der zurückgestellte `WindowHost`: kein Anlegen von Fenstern, keine Menüs.
- Nebentabellen nach Fenster-Objekt auf `page.id` umstellen: `attention-window.ts:14-17`, `window-title.ts:13`. Die zweite Suche von Seite zu Fenster in `adapters/electron/dialog.ts:7-11` nutzt das Register.
- `tests/lint/grenzen.test.ts:77-88` sucht die Wörter `WebContents` und `BrowserWindow`; `BaseWindow` und `WindowRef` ergänzen.
- Native Menüs bleiben vorerst bei Electron (`menu.ts`, `menu-template.ts`, `session-menu.ts`, `explorer/context-menu.ts`); sie bekommen die Seite statt des Fensters. Das Befehls-Register (Welle 4) ist der nächste Schritt.

## Abnahmekriterien

- [x] Kein Typ `WindowRef`, `BaseWindow`, `BrowserWindow` oder `WebContents` außerhalb von `windows.ts`, `src/main/app/`, `src/main/adapters/electron/` und den Menü-Dateien (Lint-Test).
- [x] Die Routen, `quit-question.ts`, `open-environment.ts` und `sessions/index.ts` importieren `windows.ts` nicht mehr.
- [x] Unit-Test des Registers mit `tests/unit/fake-window.ts`.
- [x] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
- 2026-12-09, umgesetzt auf `fund/technik-118` (auf `feature/fundament` 5f7ba69). `VITEST_MAX_WORKERS=1 npm run check` grün (432 Testdateien, 4679 Tests); `npm run quality:change -- --base feature/fundament`: „No introduced issues in 51 changed files“. Nur unter Linux geprüft.
- Offen: „E2E-Stufe `fake` ist grün“ bleibt ohne Haken; E2E läuft der Koordinator einmal je Welle. Darum noch nicht in der Prüfspalte.
- Umsetzung: Port `src/main/ports/window-registry.ts`, umgesetzt als `electronWindows` in `windows.ts`; `src/main/window-registry.ts` reicht es weiter (`provideWindowRegistry` in `compose`, wie `system-host.ts`). Routen, `quit.ts`, `quit-question.ts`, `open-environment.ts`, `sessions/index.ts` und `menu.ts` holen Seiten dort. `WindowRef`, `windowRefOf`, `openWindows`, `appPages`, `zoomWindow` sind weg.
- Abweichungen vom Entwurf:
  - `environmentPages()` ohne Argument: Alle Aufrufer brauchen alle Umgebungs-Fenster. Zusätzlich `pages()` (alle Seiten) für `quit-question.ts`, den Fortschritt in `quit.ts` und `broadcast`.
  - `setProgress(pageId, text | undefined)`: `quit.ts` ruft es je Seite; Taskleiste und Titel setzt das Register.
  - Fenster anlegen und die Liste der Startseite bleiben bei `windows.ts`: `open-environment.ts` bekommt beides über `provideEnvironmentWindows({ show, showRecent })` aus `compose`, schließt das alte Fenster über `closePage`. Das Melden an die Startseite blieb in `windows.ts`, weil die fallow-Zone `main-mit-ipc` nur schrumpfen darf und `open-environment.ts` nicht darin steht.
  - `routeApp` bekommt `showStartPage` und `showMenu` als `AppWindowShell` aus `compose` (über `RouteDependencies.windows`) statt `platform`.
  - Menüs: `MenuActions` nehmen die Seite (`Page | null`); `menuTemplate` setzt sie über `actions.pageOf(window)` um. `session-menu.ts` und `explorer/context-menu.ts` zeigen ihr Menü über `popupMenuOn(page, menu)` aus `windows.ts`.
  - `adapters/electron/dialog.ts`: `electronDialog` ist jetzt eine Fabrik, die die Suche Seite → Fenster (`windowOfPage` aus `windows.ts`) bekommt; `app/host-parts.ts` und `tests/fakes/system-host.ts` reichen sie hinein. Der Port gibt kein Fenster heraus, darum nicht über `WindowRegistry` selbst.
  - Damit der Lint-Test nur `windows.ts`, `app/`, `adapters/electron/` und die vier Menü-Dateien ausnimmt, nehmen `attention-window.ts` und `window-state-store.ts` strukturelle Fenster-Typen, und `ipc/sender.ts` fragt `hasAppWindow` in `windows.ts` statt `BrowserWindow.fromWebContents`. Die drei standen bisher in der Ausnahmeliste.
  - Nebentabellen nach `page.id`: `attention-window.ts` (räumt bei `closed` auf) und `window-title.ts` (`forgetTitle` bei `closed` aus `windows.ts`). Der Fortschritt hinter dem Titel gilt jetzt je Seite statt global.
  - `tests/lint/feste-texte.test.ts`: zwei Einträge für `provideWindowRegistry fehlt.` und `provideEnvironmentWindows fehlt.`, wie bei den anderen `provide…`-Fehlern.
- Nicht geändert: `title-bar.ts` tippt `webContents` weiter strukturell (nur Kommentare nennen `BrowserWindow`); `ports/page.ts` sagt noch, Fragen und `scopeOf` verglichen Objekte (62/120). Wie viele Dateien Electron noch transitiv laden, ist nicht gezählt.
- 2026-12-09, Review: Alle Kriterien halten. Port `ports/window-registry.ts` gibt nur `Page`, `Environment` und JSON heraus; Routen, `quit-question.ts`, `open-environment.ts` und `sessions/index.ts` importieren `windows.ts` nicht (grep; `quit.ts` holte in b7462ec noch `allowClosing`, seit reliability/08 nicht mehr). Menüs bekommen `Page | null` über `pageOf`. Nebentabellen in `attention-window.ts` und `window-title.ts` nach `page.id`, beim `closed` geräumt (`webContents.id` wird in Electron nicht wiederverwendet). `electronDialog` bekommt `windowOfPage` aus `windows.ts`, gleiche Suche wie vorher (offenes, nicht zerstörtes Fenster der Seite). `askQuit` fragt unverändert einmal. Mutation: `BaseWindow` bzw. `WindowRef` in `ipc/routes/git.ts` lässt den Lint-Test in `grenzen.test.ts` scheitern; Ausnahmeliste nur geschrumpft, keine neuen Unterdrückungen. 17 betroffene Testdateien grün (242 Tests). E2E aller Stufen grün am Wellenende 5b1443a (enthält b7462ec), nur Linux.
