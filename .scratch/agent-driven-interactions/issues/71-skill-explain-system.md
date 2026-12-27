---
stage: verify
---

# 71: Kommandos und Skill für die Story

**What to build:** Ein Agent erklärt ein frisch geklontes Projekt in Bildern, Schritt für Schritt, nur mit Node.

**Type:** task

**Status:** claimed

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md)

## Abnahmekriterien

- [x] `types`, `docs`, `check`, `render` und `story` laufen aus einem Ordner ohne `node_modules`.
  - Beleg: befehl · `types`, `docs`, `check`, `render`, `story` in einem Ordner ohne `node_modules`, alle Exit 0 · 7781cb225
- [x] `check` nennt Belege, deren Datei oder Zeile es nicht gibt.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts in der CI bestanden · 7781cb225
- [x] `story` schreibt ein PNG je Schritt und eine HTML-Seite, die ohne Netz öffnet; ohne Browser SVG mit Grund.
  - Beleg: befehl · `story` schrieb sechs PNG und `index.html` ohne Verweise ins Netz (Windows, Edge) · 7781cb225
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts („ohne Browser SVG“) in der CI bestanden · 7781cb225
- [x] Das eingecheckte Bündel passt zum Quelltext, sonst schlägt ein Test fehl.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts („das Bündel passt zum Quelltext“) in der CI bestanden · 7781cb225
- [x] Die Beispielstory über Minimap besteht `check`.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts („die Story über Minimap ist gültig“) in der CI bestanden · 7781cb225

## Comments

- 2026-12-23: Umgesetzt. Typecheck, oxlint, `quality:change` und die betroffenen Unit-Tests (30687) sind lokal grün. Kriterien bleiben offen, bis die CI auf dem Commit grün ist.
- 2026-12-23: `CI grün` auf 7781cb225 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51431547614)). Er deckt Linux ab; macOS, Windows und das Paket liefen noch nicht.
- 2026-12-23: PNG nur unter Windows mit Edge ausprobiert.
- 2026-12-23: Nach dem Merge von `main` `CI grün` auf 873dc57f6 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51446582823), Linux, ganze E2E-Suite der ersten Stufe). `quality:change` ohne neuen Befund.
