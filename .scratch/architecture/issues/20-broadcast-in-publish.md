---
stage: verify
---

# 20: `broadcast` in `ipc/publish.ts`

**Früher:** `technik/52`

**What to build:** `broadcast(entry, value)` in `src/main/ipc/publish.ts` schickt ein Ereignis an alle Seiten. Es ersetzt die vier Schleifen über `BrowserWindow.getAllWindows()`.

**Type:** task

**Blocked by:** 19

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `broadcast` läuft über eine Liste `pages()`, die `windows.ts` liefert, und überspringt zerstörte Seiten.
- Ersetzt: `sidebar-width.ts:45`, `auto-save.ts:41`, `workflow/preferences.ts:64`, `menu.ts:151`.

## Dateien

- `src/main/ipc/publish.ts` (+ Test)
- `src/main/windows.ts`
- die vier Aufrufer

## Risiken

- E2E-Fall zum Sprachwechsel.

## Abnahmekriterien

- [x] In den vier Dateien steht kein `BrowserWindow.getAllWindows` mehr.
- [x] Unit-Test: zerstörte Seiten werden übersprungen, alle anderen bekommen das Ereignis genau einmal.
- [x] `npm run check` grün.

## Comments

- `publish.ts` bleibt ohne Electron-Import: `broadcast` nimmt die Seiten aus einer Funktion, die `app/compose.ts` mit `providePages(appPages)` setzt; `appPages()` steht in `windows.ts` und liefert die `webContents` der nicht zerstörten Fenster. Vor `providePages` wirft `broadcast` (`providePages fehlt.`, in `tests/lint/feste-texte.test.ts` erlaubt).
- `broadcast` prüft zusätzlich `isDestroyed()` je Seite; bisher taten die Schleifen das nicht (`getAllWindows` listet zerstörte Fenster nicht).
- Der E2E-Fall zum Sprachwechsel (Menü, `tests/e2e/sprache/`) ist nicht gelaufen: E2E läuft beim Koordinator. Außerdem `session-baum.e2e.mjs` (Seitenleistenbreite) und die Fälle zu „Automatisch speichern“ und Board-Einstellungen.
