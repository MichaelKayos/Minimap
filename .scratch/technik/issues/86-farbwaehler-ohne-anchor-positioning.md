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
- Entwurf trägt nicht (Umsetzung 2026-12-08 abgebrochen, nichts geändert): Der Farbwähler nutzt `popover="auto"`, liegt also in der obersten Ebene (top layer). Dort ist der umgebende Block der Viewport, ein `position: relative`-Container darüber wirkt nicht. Geprüft in Electrons Chromium mit Knopf bei x=200, y=300: mit `position: absolute; top: 100%; right: 0` im relativen Container öffnete das Popover am rechten Viewport-Rand (x≈902–945, y=624), mit `position: fixed; inset: auto` oben links (x=0, y=4). Ein `popover="manual"` liegt ebenso in der obersten Ebene. Möglich: (1) Rückfall in JS nur bei `!CSS.supports('anchor-name', '--a')`: in `opened()` `getBoundingClientRect()` des Knopfs lesen, `top`/`right` in px setzen, nach oben klappen, wenn unten kein Platz ist; der Komponententest prüft dann die Position. (2) Im Rückfall ohne Popover-API, mit eigenem Schließen bei Klick daneben und Esc (größer). Entscheidung steht aus.
