# 68: Wächter nehmen `Page`

**What to build:** Die sechs Wächter, die ihren Bereich über `scopeOf` holen, nehmen `Page` statt `WebContents`. Reiner Typwechsel.

**Type:** task

**Blocked by:** 66

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `explorer/watch.ts`, `explorer/preview-watch.ts`, `explorer/canvas-watch.ts`, `explorer/file-search.ts`, `workflow/watch.ts`, `git/branch-watch.ts`.

## Dateien

- die sechs Dateien und ihre Tests

## Abnahmekriterien

- [ ] Die sechs Dateien importieren `electron` nicht mehr.
- [ ] Keine Änderung zur Laufzeit.
- [ ] `npm run check` grün.

## Comments
