# 168: `compose` importiert keinen Adapter

**What to build:** `compose` importiert keinen Adapter.

**Type:** task

**Blocked by:** [technik/163](163-ein-abbau.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.4, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.2. **Was:** `AppParts` trägt auch Fenster, Menü, PTY, App-Daten und CLI. `compose` importiert nichts aus `adapters/`. Der E2E-Einstieg nutzt `hostParts()` mit Ersatz für einzelne Teile. Die Bündel für Fortsetzen, Stoppen und Umbenennen baut das Modul Sessions, nicht `compose`. `pty-spawner.ts`, `permissions.ts` und das `switch` in `followWindowLifecycle` gehen in ihre Aufrufer auf.

## Abnahmekriterien

- [ ] `tests/unit/main/app/compose.test.ts` kommt ohne `vi.mock` aus.
- [ ] `tests/e2e/build/main.ts` wiederholt keine Verdrahtung.
- [ ] Ein neuer Port braucht höchstens fünf Dateien (Port, Adapter, `host-parts`, Fake, Verbraucher); im Rezept nachgezählt.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
