# 85: `dev:web`: die Oberfläche im Browser, als Rauchtest in Chromium und WebKit

**What to build:** `npm run dev:web` startet die Oberfläche in einem normalen Browser mit dem falschen Transport und festen Beispieldaten. Ein Playwright-Rauchtest öffnet die Umgebungsansicht in Chromium und WebKit. Das zeigt früh, was in WKWebView und WebKitGTK anders läuft, ersetzt aber E2E nicht.

**Type:** task

**Blocked by:** 82

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt F4. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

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

- [ ] `npm run dev:web` zeigt die Umgebungsansicht im Browser ohne Fehler in der Konsole.
- [ ] Ein Rauchtest (`npm run test:web`) läuft in Chromium und WebKit; was in WebKit abweicht, steht unter „Comments“ (unter anderem `@container`, `:has()`, `color-mix`, `scrollbar-gutter`, `<dialog>.showModal`, Farbwähler).
- [ ] `npm run check` grün.

## Comments
