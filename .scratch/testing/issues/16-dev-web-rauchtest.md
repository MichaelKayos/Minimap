---
stage: verify
---

# 16: `dev:web`: die Oberfläche im Browser, als Rauchtest in Chromium und WebKit

**Früher:** `technik/85`

**What to build:** `npm run dev:web` startet die Oberfläche in einem normalen Browser mit dem falschen Transport und festen Beispieldaten. Ein Playwright-Rauchtest öffnet die Umgebungsansicht in Chromium und WebKit. Das zeigt früh, was in WKWebView und WebKitGTK anders läuft, ersetzt aber E2E nicht.

**Type:** task

**Blocked by:** 14

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt F4. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- `vite.config.web.ts` mit `root: src/renderer`, dem Vue-Plugin und denselben `define`-Werten; ein Einstieg, der `window.minimap` aus `createApi(fakeTransport)` setzt, bevor `src/renderer/src/main.ts` lädt.
- Feste Daten für: Startseite, Umgebungsansicht mit einigen Sessions, Explorer mit einem kleinen Baum, leeres Terminal, Board mit einigen Tickets.
- Bewusst nicht: Terminals mit Ausgabe, Wächter, Schreiben von Tickets, mehrere Fenster. Ein Backend im Browser nachzubauen wäre eine zweite Implementierung des Hauptprozesses.
- Die CSP aus `index.html` wird als Header gesetzt, damit sie auch hier gilt.

## Dateien

- `vite.config.web.ts` (neu), `package.json`
- Einstieg und Beispieldaten unter `tests/web/`
- ein Playwright-Projekt für Chromium und WebKit

## Risiken

- Playwright WebKit muss installiert sein (`npx playwright install webkit`); nicht Teil von `npm run check`.

## Abnahmekriterien

- [x] `npm run dev:web` zeigt die Umgebungsansicht im Browser ohne Fehler in der Konsole.
- [x] Ein Rauchtest (`npm run test:web`) läuft in Chromium und WebKit; was in WebKit abweicht, steht unter „Comments“ (unter anderem `@container`, `:has()`, `color-mix`, `scrollbar-gutter`, `<dialog>.showModal`, Farbwähler).
- [x] `npm run check` grün.

## Comments

- Umsetzung: `vite.config.web.ts` (Einstieg über ein Vite-Plugin, das `src/main.ts` im HTML durch `tests/web/entry.ts` ersetzt; CSP als Header aus `index.html` gelesen), `tests/web/` (Einstieg, Beispieldaten, Playwright-Konfiguration, `smoke.web.mjs`), Skripte `dev:web` und `test:web`. Außerhalb der Dateiliste: `tsconfig.node.json`, `tsconfig.web.json` (neue Dateien einbezogen) und `.fallowrc.jsonc` (neue Einstiege). `?view=start` zeigt die Startseite.
- Zweites Kriterium offen: Auf diesem Rechner (Linux) ist weder Playwright-Chromium noch -WebKit installiert (nichts heruntergeladen), `npm run test:web` ist darum nicht gelaufen. Die Abweichungen in WebKit (`@container`, `:has()`, `color-mix`, `scrollbar-gutter`, `<dialog>.showModal`, Farbwähler) sind nicht untersucht.
- Erstes Kriterium: geprüft im Chromium von Electron (Playwright `_electron` lud `http://127.0.0.1:5174/`): Umgebungsansicht, Startseite und Board erscheinen, keine Fehler und Warnungen in der Konsole. Nicht in Playwright-Chromium oder WebKit.
- Die Sessions im Raster zeigen „Terminal wird verbunden …“ (leeres Terminal: `terminal.attach` antwortet `true`, keine Ausgabe).
- `npm run check`: Exit 0 (4163 Tests grün); fallow berichtet nur (ein ungenutzter Typ in `src/main/windows.ts`, nicht aus diesem Ticket).
- Rauchtest (Koordination, 2026-12-08, nach `npx playwright install chromium webkit`): Chromium 3 von 3 grün. WebKit startet nicht: dem System fehlt `libavif16` (`sudo npx playwright install-deps` oder `sudo apt-get install libavif16`, braucht einen Menschen). Kriterium bleibt offen, bis WebKit läuft und die Abweichungen notiert sind. Ausgabe des Tests jetzt unter `artifacts/web/` (ignoriert) statt `test-results/`.
- WebKit (Koordination, 2026-12-08, nach `sudo apt-get install libavif16`): `npm run test:web` 3-mal in Folge grün, je 6 von 6 (Chromium 3, WebKit 3). Playwright-WebKit ist Safari 27.2, Chromium 159.
- Abweichungen in WebKit: `@container`, `:has()`, `color-mix`, `scrollbar-gutter`, `<dialog>.showModal`, Popover-API und Anchor Positioning (`anchor-name`, `position-try-fallbacks`) werden alle unterstützt. Es fehlt nur `requestIdleCallback`: xterm.js schätzt dann eine Frist und warnt in der Konsole („task queue exceeded allotted deadline by …ms“). Der Rauchtest übergeht genau diese Warnung (`knownWarnings` in `tests/web/smoke.web.mjs`); alle anderen Warnungen und Fehler zählen weiter. Farbwähler: siehe `user-interface/01`, gleiche Lage wie in Chromium.

- 2026-12-13, In den ersten Windows-Läufen von test:web fehlte auf dem kalten Vite-Server der nachgeladene Hauptbereich noch nach 10 Sekunden. Die Momentaufnahme zeigte die Kopfzeile mit Platzhalter. `ab94b5a7a` wartet auf die geladene Umgebungsansicht innerhalb der bestehenden Testfrist. Alle 14 Chromium- und WebKit-Fälle bestanden danach mit einem Worker.
