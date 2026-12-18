---
stage: verify
---

# 14: Clickdummy-Werkbank: Gerüst mit Dev-Server und Kit

**Früher:** `technik/249`

**What to build:** `npm run clickdummy -- <bereich>/<thema>` startet einen Vite-Dev-Server, der `.scratch/<bereich>/prototype/<thema>/main.ts` lädt. Der Einstieg setzt mit `mountClickdummy` aus `scripts/clickdummy/` echte Komponenten der App mit dem falschen Transport aus `tests/web/` zusammen.

Plan: [Clickdummy-Werkbank](../specs/clickdummy-werkbank.md). Entscheidungen 1, 4, 5 (ohne Panel und Hash), 6, 7.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [x] `npm run clickdummy -- <bereich>/<thema>` startet einen Dev-Server mit Neuladen. Ein fehlender Ordner oder Einstieg gibt eine klare Meldung und Exit 1.
- [x] `mountClickdummy({ root, data, language })` richtet Pinia, Katalog (de/en), `styles.css` und `window.minimap` aus `createApi` mit dem falschen Transport ein. `data` ergänzt oder ersetzt die Beispieldaten aus `tests/web/sample-data.ts`, ohne sie zu kopieren.
- [x] Ein Clickdummy importiert Komponenten über dieselben Aliase wie die App, und ein `.vue` im Ordner des Clickdummys funktioniert.
- [x] `src/` importiert nie aus `.scratch/` oder `scripts/clickdummy/`. fallow (Grenzen) oder eine Lint-Regel prüft das, mit einem Test, der einen Verstoß zeigt.
- [x] Ein Beispiel unter `scripts/clickdummy/beispiel/` zeigt eine echte Komponente mit eigenen Daten. Ein Unit-Test prüft, dass `mountClickdummy` sie mit diesen Daten zeichnet.
- [x] `npm run check` und `npm run quality:change` sind grün.

## Comments

2026-12-17 (Orchestrator): Gebaut in Welle 1 (a724d45c8, 1900bbd2e, 642c0b54f, bc692b05a), Prüfung am Ende. check:fast, ESLint und quality:change grün; `npm run check` folgt am Ende. Hinweise des Schreibers: `root` ist ein Lader (`() => import(...)`), `mountClickdummy` einmal je Seite, Grenze über ESLint (fallow liest `.scratch/` nicht), eigenes Vitest-Projekt `clickdummy`; AGENTS.md nennt das Projekt noch nicht (user-interface/18).

2026-12-17 (Orchestrator, Abschluss): CI von PR #103 auf dem Stand nach dem neuen Schnitt der Bereiche ganz grün: Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget und fallow (das ist `npm run check`), Node 26, Plattform macOS und Windows, E2E Linux (drei Teile, weitere Stufen, Paket). Lokal: Typprüfung, Format, Skript- und Werkbank-Tests (965), Lint-Test der Grenze, `quality:change` ohne Befund, `clickdummy-static.web.mjs` in Chromium und WebKit 10/10. Kriterien abgehakt, in die Prüfspalte. Von Hand prüfen: `npm run clickdummy -- hotkeys-anzeigen/uebersicht` im Browser durchklicken, Panel „Prototyp“ und Hash-Links aus dem README des Pilots; schmale Fenster (siehe user-interface/19).
