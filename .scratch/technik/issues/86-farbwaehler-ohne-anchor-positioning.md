# 86: Farbwähler ohne CSS Anchor Positioning

**What to build:** Der Farbwähler in der Workflow-Konfiguration nutzt `anchor-name`, `position-anchor` und `position-try-fallbacks`. Safari unterstützt das erst ab Version 27 vollständig, der Stand in WebKitGTK ist offen. Ohne Unterstützung steht das Popover künftig unter dem Knopf.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt F1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `@supports not (anchor-name: --a)` in `workflow/ConfigColorPicker.vue:55-67,127-138`: das Popover in einem Container mit `position: relative`, unter dem Knopf.
- In Chromium ändert sich nichts.

## Dateien

- `src/renderer/src/components/workflow/ConfigColorPicker.vue` (+ Test)

## Abnahmekriterien

- [ ] Komponententest: Der Container für den Rückfall ist vorhanden.
- [ ] In Chromium sieht der Farbwähler aus wie vorher (Screenshot vorher/nachher unter „Comments“ oder E2E-Fall).
- [ ] Prüfung in WebKit über `dev:web` (Ticket 85), sobald es das gibt; bis dahin steht das als offen unter „Comments“.
- [ ] `npm run check` grün.

## Comments
