---
stage: verify
---

# 01: Farbwähler ohne CSS Anchor Positioning

**Früher:** `technik/86`

**What to build:** Der Farbwähler in der Workflow-Konfiguration nutzt `anchor-name`, `position-anchor` und `position-try-fallbacks`. Safari unterstützt das erst ab Version 27 vollständig, der Stand in WebKitGTK ist offen. Ohne Unterstützung steht das Popover künftig unter dem Knopf.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt F1. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

Neu gefasst am 2026-12-08 (Entscheidung des Nutzers: Variante 1 aus den Comments). Der erste Entwurf trug nicht, weil das Popover in der obersten Ebene liegt.

- Rückfall in JS, nur wenn `CSS.supports('anchor-name', '--a')` falsch ist: beim Öffnen des Popovers (`toggle`-Ereignis bzw. `opened()`) liest die Komponente `getBoundingClientRect()` des Knopfs und setzt `top` und `right` des Popovers in px (rechtsbündig unter dem Knopf, Abstand wie heute).
- Reicht der Platz unter dem Knopf nicht, klappt das Popover nach oben (wie heute `position-try-fallbacks`).
- Die Popover-API bleibt: Schließen bei Klick daneben und Esc wie heute.
- In Chromium ändert sich nichts: dort greift weiter das CSS mit `anchor-name`; der JS-Zweig läuft nicht.

## Dateien

- `src/renderer/src/components/workflow/ConfigColorPicker.vue` (+ Test)

## Abnahmekriterien

- [x] Komponententest: Ohne Unterstützung für `anchor-name` steht das Popover nach dem Öffnen unter dem Knopf (bzw. darüber, wenn unten kein Platz ist); mit Unterstützung setzt die Komponente keine Position.
- [x] In Chromium sieht der Farbwähler aus wie vorher (Screenshot vorher/nachher unter „Comments“ oder E2E-Fall).
- [x] Prüfung in WebKit über `dev:web` (Ticket testing/16), sobald es das gibt; bis dahin steht das als offen unter „Comments“.
- [x] `npm run check` grün.

## Comments
- Entwurf trägt nicht (Umsetzung 2026-12-08 abgebrochen, nichts geändert): Der Farbwähler nutzt `popover="auto"`, liegt also in der obersten Ebene (top layer). Dort ist der umgebende Block der Viewport, ein `position: relative`-Container darüber wirkt nicht. Geprüft in Electrons Chromium mit Knopf bei x=200, y=300: mit `position: absolute; top: 100%; right: 0` im relativen Container öffnete das Popover am rechten Viewport-Rand (x≈902–945, y=624), mit `position: fixed; inset: auto` oben links (x=0, y=4). Ein `popover="manual"` liegt ebenso in der obersten Ebene. Möglich: (1) Rückfall in JS nur bei `!CSS.supports('anchor-name', '--a')`: in `opened()` `getBoundingClientRect()` des Knopfs lesen, `top`/`right` in px setzen, nach oben klappen, wenn unten kein Platz ist; der Komponententest prüft dann die Position. (2) Im Rückfall ohne Popover-API, mit eigenem Schließen bei Klick daneben und Esc (größer). Entscheidung: Variante 1 (Nutzer, 2026-12-08), Entwurf oben neu gefasst.
- Umsetzung 2026-12-08: `placeWithoutAnchor()` in `ConfigColorPicker.vue`, aufgerufen aus `opened()`; nur bei `!CSS.supports('anchor-name', '--a')`. Setzt inline `margin: 0`, `top` und `right` in px (Abstand 4px wie `margin`), oben statt unten, wenn unten kein Platz ist und oben schon. Abweichung: das Popover braucht dafür `margin: 0` inline, weil das CSS-`margin-top` sonst den Abstand doppelt zählt; nur im Rückfall.
- Chromium vorher/nachher: `npm run dev:web`, geladen in Electrons Chromium über Playwright `_electron` (Workflow konfigurieren, erster Farbwähler geöffnet), Fenster 1200x800. Gemessen: Knopf x 843–871, y 437–465; Popover vorher und nachher identisch bei x 753,8–871, y 468,9–658,9; nachher ohne Inline-Position (nur `position-anchor`). Screenshots (nicht eingecheckt): `artifacts/farbwaehler-vorher.png`, `artifacts/farbwaehler-nachher.png`.
- Rückfall in Chromium erzwungen (Prüfung `CSS.supports` vorübergehend auf falsch gesetzt, nicht eingecheckt): Inline `margin: 0; top: 468.891px; right: 329px`, Popover liegt exakt an derselben Stelle wie mit Anker (`artifacts/farbwaehler-fallback.png`). Das Hochklappen ist nur im Komponententest geprüft.
- Offen: Prüfung in WebKit; WebKit ist hier nicht installiert, daher bleibt das Kriterium ungetickt und `stage` unverändert.
- WebKit (Koordination, 2026-12-08): über `npm run dev:web` in Playwright-WebKit (Safari 27.2) und Chromium, Konfiguration des Workflows, erster Farbwähler, Fenster 1280 × 800. Je nativ und mit erzwungenem Rückfall (`CSS.supports('anchor-name', …)` per Init-Skript falsch). In allen vier Läufen steht das Popover rechtsbündig 4 px unter dem Knopf (Knopf rechts bei x=926, Popover x 807,7–926, oben = Unterkante Knopf + 4); im Rückfall setzt die Komponente `margin: 0; top; right` inline, nativ nichts. Safari 27.2 kann Anchor Positioning selbst; der Rückfall greift dort nicht, ist aber in WebKit geprüft. Bilder lokal unter `artifacts/farbwaehler/` (nicht eingecheckt).
