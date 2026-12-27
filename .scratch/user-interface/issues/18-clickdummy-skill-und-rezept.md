---
stage: verify
---

# 18: Clickdummy-Werkbank: Skill und Rezept

**Früher:** `technik/253`

**What to build:** Der Skill `ui-clickdummy` baut neue Clickdummies mit der Werkbank statt als HTML-Datei. Ein Rezept `docs/howto/clickdummy.md` beschreibt den Weg.

Plan: [Clickdummy-Werkbank](../specs/clickdummy-werkbank.md). Entscheidungen 7, 9.

**Type:** task

**Blocked by:** 17

**Status:** needs-triage

## Abnahmekriterien

- [x] `.claude/skills/ui-clickdummy/SKILL.md`: Abschnitt „Build“ auf die Werkbank umgestellt (Ort, `npm run clickdummy`, Kit, Panel, Hash, Lastdaten). Abschnitt „Check“ nutzt den statischen Build. Die Regeln aus DESIGN.md und „No explanatory text“ bleiben. Die Referenz ist der Pilot.
- [x] `docs/howto/clickdummy.md` als Rezept, verlinkt aus `docs/howto/README.md`. `docs/architecture.md` nennt `scripts/clickdummy/` und die Grenze zu `src/`.
- [x] Die Skills `implement-ticket` und `implement-feature` sagen, dass ein Entwurf als `.vue` aus dem Clickdummy nach `src/` umzieht.
- [x] `GLOSSARY.md` (Abschnitt „Für Entwickler“): Eintrag „Clickdummy-Werkbank“.

## Comments

2026-12-17 (Orchestrator): Gebaut in Welle 4 (405db052d, sonnet), Prüfung am Ende. Skill `ui-clickdummy` auf die Werkbank, Rezept `docs/howto/clickdummy.md`, Abschnitt in `docs/architecture.md`, Glossar, AGENTS.md (Projekt `clickdummy`, zwei Befehle), Absätze in `implement-ticket` und `implement-feature`.

2026-12-17 (Orchestrator, Abschluss): CI von PR #103 auf dem Stand nach dem neuen Schnitt der Bereiche ganz grün: Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget und fallow (das ist `npm run check`), Node 26, Plattform macOS und Windows, E2E Linux (drei Teile, weitere Stufen, Paket). Lokal: Typprüfung, Format, Skript- und Werkbank-Tests (965), Lint-Test der Grenze, `quality:change` ohne Befund, `clickdummy-static.web.mjs` in Chromium und WebKit 10/10. Kriterien abgehakt, in die Prüfspalte. Von Hand prüfen: `npm run clickdummy -- hotkeys-anzeigen/uebersicht` im Browser durchklicken, Panel „Prototyp“ und Hash-Links aus dem README des Pilots; schmale Fenster (siehe user-interface/19).
