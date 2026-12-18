---
stage: verify
---
# 32: Struktureller `Page`-Port

**Früher:** `technik/66`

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

- [x] Typtest: `WebContents` ist `Page` zuweisbar.
- [x] `publish.ts`, `window-scope.ts`, `window-question.ts` und `stop-question.ts` importieren `electron` nicht mehr, auch nicht als Typ.
- [x] Keine Änderung zur Laufzeit; die vorhandenen Tests laufen unverändert.
- [x] `npm run check` grün.

## Comments

- Typtest in `src/main/app/page.test.ts`, nicht in `ports/`: Die Grenzregel verbietet `electron` in `ports/` auch in Tests. Er läuft über `npm run typecheck` (`expectTypeOf<WebContents>().toExtend<Page>()`).
- Wo eine Funktion weniger braucht, nimmt sie einen Ausschnitt des Ports: `publish(target: Pick<Page, 'send'>)`, `providePages`/`broadcast` mit `Pick<Page, 'isDestroyed' | 'send'>`, `scopeOf(page: Pick<Page, 'isDestroyed'>)`. So laufen die vorhandenen Tests mit ihren schmalen Attrappen unverändert.
- `trackWindowScopes` behält seine eigene Schnittstelle mit `on(...)`: Die Ereignisse gehören zum Zusammenbau, nicht zum Port.
- `quit-question.ts` importiert `electron` weiter (`BrowserWindow`, `questionWindow`); nur `ready()` nimmt `Page`, wie im Entwurf.
