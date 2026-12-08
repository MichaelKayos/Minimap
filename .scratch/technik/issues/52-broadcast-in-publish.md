# 52: `broadcast` in `ipc/publish.ts`

**What to build:** `broadcast(entry, value)` in `src/main/ipc/publish.ts` schickt ein Ereignis an alle Seiten. Es ersetzt die vier Schleifen über `BrowserWindow.getAllWindows()`.

**Type:** task

**Blocked by:** 51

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

- [ ] In den vier Dateien steht kein `BrowserWindow.getAllWindows` mehr.
- [ ] Unit-Test: zerstörte Seiten werden übersprungen, alle anderen bekommen das Ereignis genau einmal.
- [ ] `npm run check` grün.

## Comments
