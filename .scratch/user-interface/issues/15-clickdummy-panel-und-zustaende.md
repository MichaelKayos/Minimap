---
stage: verify
---

# 15: Clickdummy-Werkbank: Panel „Prototyp“, Hash-Zustände und Lastdaten

**Früher:** `technik/250`

**What to build:** Das Kit bietet die Bausteine, die der Skill `ui-clickdummy` heute von Hand verlangt: Zustände über Hash-Links, ein Panel „Prototyp“ und einen zweiten Datensatz für Last.

Plan: [Clickdummy-Werkbank](../specs/clickdummy-werkbank.md). Entscheidung 5.

**Type:** task

**Blocked by:** 14

**Status:** needs-triage

## Abnahmekriterien

- [x] Ein Clickdummy meldet benannte Zustände an. `#<zustand>` (auch mit `&panel`) öffnet ihn direkt, und ein Wechsel schreibt den Hash.
- [x] Ein ruhiger Knopf „Prototyp“ öffnet ein Seitenpanel. Es zeigt ein Protokoll der Schreibzugriffe aus dem falschen Transport (Kanal, Datei, Inhalt), Schalter für vom Clickdummy gemeldete Randfälle und „Zurücksetzen“, das auch localStorage leert.
- [x] Ein zweiter Datensatz für Last ist über einen Schalter und `#last` erreichbar.
- [x] Das Panel liegt außerhalb der App-Fläche und nutzt die Stile der App. Seine Texte stehen nicht im Katalog der App.
- [x] Unit-Tests für Hash, Protokoll und Zurücksetzen; `npm run check` grün.

## Comments

2026-12-17 (Orchestrator): Gebaut in Welle 2 (9d7d5be6a, 9f101233f, 346159d59), Prüfung am Ende. Vitest-Projekt `clickdummy` 32/32, ESLint und quality:change grün; oxlint in check:fast einmal aus Speichermangel abgebrochen, einzeln grün. API: `mountClickdummy({ root, data, loadData, states, edgeCases, language })`, `useClickdummy()`. Randfälle stehen auch im Hash und laden neu.

2026-12-17 (Orchestrator, Abschluss): CI von PR #103 auf dem Stand nach dem neuen Schnitt der Bereiche ganz grün: Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget und fallow (das ist `npm run check`), Node 26, Plattform macOS und Windows, E2E Linux (drei Teile, weitere Stufen, Paket). Lokal: Typprüfung, Format, Skript- und Werkbank-Tests (965), Lint-Test der Grenze, `quality:change` ohne Befund, `clickdummy-static.web.mjs` in Chromium und WebKit 10/10. Kriterien abgehakt, in die Prüfspalte. Von Hand prüfen: `npm run clickdummy -- hotkeys-anzeigen/uebersicht` im Browser durchklicken, Panel „Prototyp“ und Hash-Links aus dem README des Pilots; schmale Fenster (siehe user-interface/19).
