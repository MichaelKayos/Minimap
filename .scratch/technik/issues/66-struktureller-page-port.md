# 66: Struktureller `Page`-Port

**What to build:** Ein Typ `Page` in `src/main/ports/page.ts`, den `WebContents` schon erfüllt. Die Blattmodule des IPC nehmen `Page` statt `WebContents`, ohne Adapter und ohne Änderung zur Laufzeit: Aufrufer übergeben weiter `WebContents`.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `interface Page { readonly id: number; send(channel: string, ...args: unknown[]): void; isDestroyed(): boolean; isCrashed(): boolean; isLoading(): boolean }`.
- Umstellen: `ipc/publish.ts` (`target: Pick<Page, 'send'>`), `ipc/window-scope.ts` (`scopeOf(page: Page)`), `window-question.ts`, `stop-question.ts`, `ready()` in `quit-question.ts`.
- Zwei Lebensdauern bleiben getrennt: `id` steht für das Fenster (später das Tauri-Label), der Bereich aus `scopeOf` für den aktuellen Seitenaufruf.
- `send(channel, ...args)` bleibt roh; das typisierte `publish(page, entry, value)` bleibt die einzige Stelle, die sendet.

## Dateien

- `src/main/ports/page.ts` (neu)
- `src/main/ipc/publish.ts`, `ipc/window-scope.ts`, `window-question.ts`, `stop-question.ts`, `quit-question.ts` und ihre Tests

## Abnahmekriterien

- [ ] Typtest: `WebContents` ist `Page` zuweisbar.
- [ ] `publish.ts`, `window-scope.ts`, `window-question.ts` und `stop-question.ts` importieren `electron` nicht mehr, auch nicht als Typ.
- [ ] Keine Änderung zur Laufzeit; die vorhandenen Tests laufen unverändert.
- [ ] `npm run check` grün.

## Comments
