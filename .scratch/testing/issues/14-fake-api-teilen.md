---
stage: verify
---

# 14: `fake-api` in einen vi-freien Kern und eine Vitest-Hülle teilen

**Früher:** `technik/82`

**What to build:** `tests/unit/fake-api.ts` hängt an Vitest (`vi.fn`) und läuft darum nicht im Browser. Es wird geteilt: ein Kern ohne Vitest auf der Ebene des `Transport` und eine dünne Hülle mit `vi.fn` für die 77 Testdateien, die es nutzen.

**Type:** task

**Blocked by:** architecture/29

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt F4, G. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- Kern `tests/support/fake-transport.ts`: `createFakeTransport()` mit einer Tabelle der Handler je Kanal, `emit(channel, value)` und den `boot`-Werten. Kein Import aus `vitest`.
- `tests/unit/fake-api.ts` baut die API über `createApi(fakeTransport)` und legt `vi.fn` darum; `createFakeApi`, `emit`, `emitFor` und `listeners` behalten ihre Signaturen.

## Dateien

- `tests/unit/fake-api.ts`, `api-module.ts`, `mount.ts`
- neuer Kern unter `tests/support/`

## Risiken

- Die Typen in `fake-api.ts` sind verschachtelt; die 77 Testdateien dürfen sich nicht ändern müssen.

## Abnahmekriterien

- [x] Der Kern importiert nichts aus `vitest`.
- [x] Alle Renderer-Tests laufen ohne Änderung an den Testdateien.
- [x] `npm run check` grün.

## Comments

Umsetzung: `tests/support/fake-transport.ts` (`createFakeTransport`: Handler-Tabelle je Kanal, `emit(kanal, wert)`, `boot`) ohne Vitest-Import. `createFakeApi` baut die API über `createApi` und legt `vi.fn` um jede Funktion; `emit`/`emitFor`/`listeners` übersetzen den Namen (`terminal.data`) in den Kanal. Anmeldungen zählt die Hülle selbst, weil `createApi` je Kanal nur einmal beim Transport anmeldet.

Abweichungen: `tests/support/**` ist in `tsconfig.web.json` aufgenommen (sonst unter keinem Typcheck). `api-module.ts` und `mount.ts` blieben unverändert. `emitFor` setzt `sessionId` in den Wert, weil `createApi` nach dem Wert zuordnet, nicht nach der Anmeldung.
