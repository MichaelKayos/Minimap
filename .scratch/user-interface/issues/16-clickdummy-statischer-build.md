---
stage: verify
---

# 16: Clickdummy-Werkbank: statischer Build als eine HTML-Datei

**Früher:** `technik/251`

**What to build:** `npm run clickdummy:build -- <bereich>/<thema>` baut den Clickdummy in eine einzige HTML-Datei, die sich ohne Server über `file:///` öffnen lässt.

Plan: [Clickdummy-Werkbank](../specs/clickdummy-werkbank.md). Entscheidungen 2, 8, 10.

**Type:** task

**Blocked by:** 14

**Status:** needs-triage

## Abnahmekriterien

- [x] Der Build schreibt `.scratch/<bereich>/prototype/<thema>/dist/clickdummy.html` mit Skripten, Stilen, Schriften und Bildern darin. `dist/` ist in `.gitignore`.
- [x] Die Datei öffnet über `file:///…#<zustand>` in Chromium und WebKit ohne Fehler in der Konsole. Ein Test unter `tests/web/` prüft das am Beispiel aus user-interface/14.
- [x] `impeccable shot "file:///…/clickdummy.html#<zustand>"` liefert ein Bild der Seite.
- [x] Eine neue Abhängigkeit kommt nur dazu, wenn ein eigenes kleines Vite-Plugin nicht reicht. Die Begründung steht im Ticket.
- [x] Die CI baut das Beispiel (später den Pilot) statisch; ein Bruch der Werkbank lässt sie scheitern.
- [x] `npm run check` grün.

## Comments

2026-12-17 (Orchestrator): Gebaut in Welle 2 (f7512d3d5, c6c95a60e, 15d067747), Prüfung am Ende. Eigenes Vite-Plugin `scripts/clickdummy/single-file.ts`, keine neue Abhängigkeit (Kriterium 4: Begründung entfällt). Inline-Modul, Worker als blob:-URL im klassischen Format. `tests/web/clickdummy-static.web.mjs` in Chromium und WebKit grün (6/6); CI baut das Beispiel im Job „Unit-Tests, Build und fallow (Linux)“. `impeccable shot` braucht ohne System-Chrome `IMPECCABLE_BROWSER` (user-interface/18). oxlint in check:fast aus Speichermangel abgebrochen, einzeln grün.

2026-12-17 (Orchestrator, Abschluss): CI von PR #103 auf dem Stand nach dem neuen Schnitt der Bereiche ganz grün: Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget und fallow (das ist `npm run check`), Node 26, Plattform macOS und Windows, E2E Linux (drei Teile, weitere Stufen, Paket). Lokal: Typprüfung, Format, Skript- und Werkbank-Tests (965), Lint-Test der Grenze, `quality:change` ohne Befund, `clickdummy-static.web.mjs` in Chromium und WebKit 10/10. Kriterien abgehakt, in die Prüfspalte. Von Hand prüfen: `npm run clickdummy -- hotkeys-anzeigen/uebersicht` im Browser durchklicken, Panel „Prototyp“ und Hash-Links aus dem README des Pilots; schmale Fenster (siehe user-interface/19).
