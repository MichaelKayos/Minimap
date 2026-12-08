# 118: Fenster-Register als Port; `WindowRef` aus den Funktionen

**What to build:** `type WindowRef = BaseWindow` in `windows.ts` reicht Electron-Fenster an Dateien, die `electron` nicht importieren; die Ratsche aus `65` zählt sie nicht. Rund 37 von 160 Dateien des Hauptprozesses laden Electron so über `windows.ts`. Ein schmaler Port gibt nur `Page` und JSON heraus.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `WindowRef` (`windows.ts:174`) erreicht `sessions/index.ts:276` (weiter zu `attention-window.ts`), `session-menu.ts:17`, `explorer/context-menu.ts:25`, `open-environment.ts:119`, `quit.ts:40-46`, `menu.ts` und `menu-template.ts:16-42`; `title-bar.ts:49,54` tippt `webContents` strukturell.
- Port `WindowRegistry` in `src/main/ports/`: `environmentOf(page)`, `focusedPage()`, `focusPage(pageId)`, `environmentPages(environment)`, `startPage()`, `closePage(pageId)`, `setProgress(pageId, …)`, `showAttention(pageId, …)`. Schmaler als der zurückgestellte `WindowHost`: kein Anlegen von Fenstern, keine Menüs.
- Nebentabellen nach Fenster-Objekt auf `page.id` umstellen: `attention-window.ts:14-17`, `window-title.ts:13`. Die zweite Suche von Seite zu Fenster in `adapters/electron/dialog.ts:7-11` nutzt das Register.
- `tests/lint/grenzen.test.ts:77-88` sucht die Wörter `WebContents` und `BrowserWindow`; `BaseWindow` und `WindowRef` ergänzen.
- Native Menüs bleiben vorerst bei Electron (`menu.ts`, `menu-template.ts`, `session-menu.ts`, `explorer/context-menu.ts`); sie bekommen die Seite statt des Fensters. Das Befehls-Register (Welle 4) ist der nächste Schritt.

## Abnahmekriterien

- [ ] Kein Typ `WindowRef`, `BaseWindow`, `BrowserWindow` oder `WebContents` außerhalb von `windows.ts`, `src/main/app/`, `src/main/adapters/electron/` und den Menü-Dateien (Lint-Test).
- [ ] Die Routen, `quit-question.ts`, `open-environment.ts` und `sessions/index.ts` importieren `windows.ts` nicht mehr.
- [ ] Unit-Test des Registers mit `tests/unit/fake-window.ts`.
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
