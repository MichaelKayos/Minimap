---
stage: verify
---

# 08: Anwendungsfall 1: Ansicht lesen (`view.windows`, `view.show`)

**What to build:** Die Operationen `view.windows` und `view.show` im Katalog der Agenten-API mit ihren Handlern, über MCP (`view_windows`, `view_show`) und direkt am Tor für das Mini-Brain, hinter dem Zugriff aus 07; die CLI-Befehle entstehen mit 16 aus dem Katalog ([Entwurf](../specs/agenten-api.md#anwendungsfall-1-sehen-was-der-mensch-sieht)).

**Type:** task

**Blocked by:** 05, 07, 14, 15

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `ViewSnapshot` mit typisiertem `subject` (Datei mit Eintrag und Zeile, Session mit Kennung und Status als Wort, Board mit Feature und Ticket …) als Valibot-Schema im Katalog; `text` ist dieselbe Fassung wie das Zitat im Composer (eine Projektion für beide).
  - Prüfung: standard · Test: Zitat des Composers und `text` gleich für jede Art · manual
- [x] `view.show` gibt keine Dateiinhalte, Terminalausgaben oder Verläufe heraus, nur Verweise.
  - Prüfung: review · Schema enthält kein Inhaltsfeld · manual
- [x] `view.show` gibt die Ansicht strukturiert und als Text (wie `pageQuote`) für das Fenster aus `whichWindow`; ohne Fenster `no-window`, im Tray mit Sichtbarkeit `tray`.
  - Prüfung: standard · Test mit Fake-Fenstern für jede Sichtbarkeit · manual
- [x] Beide Werkzeuge tragen `readOnlyHint: true`. Gemessen und festgehalten, ob Codex im Modus `writes` dafür nachfragt.
  - Prüfung: review · Live mit Codex CLI, Ergebnis mit Version im Ticket · manual
- [x] Ohne Umgebung des Aufrufers `no-window`; das zuletzt fokussierte Fenster der Umgebung gilt ohne Angabe (Q11).
  - Prüfung: standard · Test mit zwei Fenstern · manual
- [x] Ein Fenster einer anderen Umgebung als `X-Minimap-Folder` antwortet `outside-scope`.
  - Prüfung: standard · Test · manual

## Comments

- 2026-12-20 (Prüfung: Messung Codex 0.175.0, Orchestrator): 08.4 gemessen (`.scratch/agenten-zugriff/research/codex-messung/ergebnis.md`). Werkzeuge mit `readOnlyHint: true` laufen unter `never` und `untrusted` ohne Rückfrage; alle Operationen von Anwendungsfall 1 haben die Wirkung `read`. Claude Code nicht gemessen.
- 2026-12-21 (Prüfung: Übergabe, Orchestrator): CI grün auf 2f6a7c3f5 ([Lauf 50675038144](https://github.com/MichaelKayos/Minimap/actions/runs/50675038144): Format, Typen, oxlint, ESLint, Unit-Tests mit Coverage, fallow, Build, E2E der betroffenen Specs unter Linux; HEAD b1a039ea1 ändert danach nur die Notiz in Ticket 17); lokal `node tests/e2e/run.mjs --affected=7918934d2` 190/190 bestanden, `npm run quality:change -- --base origin/main` ohne neue Befunde. 08.1 `tests/unit/main/agent-api/view/view-handlers.test.ts` („text von view.show ist das Zitat des Composers“ je Art), Schema `tests/unit/shared/agent-api/view.test.ts`. 08.2 `view-handlers.test.ts` („das Schema der Antwort hat kein Feld für Inhalte und nimmt keins an“). 08.3 `view-handlers.test.ts` (jede Sichtbarkeit bis `tray`, `no-window`), MCP `tests/unit/main/agent-api/view/view-face.test.ts`. 08.4 `readOnlyHint` in `view-face.test.ts`; Messung mit Codex 0.175.0 siehe Kommentar oben und `.scratch/agenten-zugriff/research/codex-messung/ergebnis.md` (auch `default_tools_approval_mode="writes"`: keine Rückfrage für nur lesende Werkzeuge); das Kriterium nennt nur Codex. 08.5 und 08.6 `view-handlers.test.ts` und `tests/unit/shared/agent-api/which-window.node.test.ts` (zwei Fenster, zuletzt fokussiertes, `outside-scope`). Grenze: Eine Datei meldet die Oberfläche noch ohne Zeile und Auswahl (05.5 offen), das Schema hier hat sie. Von Hand: nichts weiter; das Verhalten im echten Fenster zeigt die Live-Prüfung in 17.
