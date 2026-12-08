# 75: Fenster-Register nach `Page`, Routen auf `Page`

**What to build:** `windows.ts` beantwortet alle Fragen zu Fenstern über `Page`. Routen, Menüs und Hinweise nutzen nur noch dieses Register; `WebContents` und `BrowserWindow` kommen danach nur noch in wenigen Dateien der Fensterhülle vor.

**Type:** task

**Blocked by:** 65, 68, 74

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

- [ ] `WebContents` und `BrowserWindow` kommen als Typ oder Wert nur noch in `windows.ts`, `ipc/sender.ts`, `attention-window.ts`, `window-state-store.ts` und unter `app/` vor; die Liste der Ausnahmen aus Ticket 65 ist entsprechend kürzer.
- [ ] Unit-Tests für das Register: Umgebung einer Seite, Seite mit Fokus, Seiten einer Umgebung.
- [ ] `npm run check` grün.

## Comments
