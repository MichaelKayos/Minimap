---
stage: verify
---

# 70: Erweiterbare Diagrammtypen und Bilder ohne App

**What to build:** Eine Diagrammdatei mit C4-Modell und Mermaid wird ohne App geprüft und als Bild gezeichnet, auf jeder Detailstufe und mit Fokus.

**Type:** task

**Status:** claimed

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md)

## Abnahmekriterien

- [x] Ein neuer Typ braucht eine Datei und eine Zeile in der Liste; Prüfung, Bild, Story und Anleitung nehmen ihn ohne weitere Änderung.
  - Beleg: test · tests/unit/shared/diagrams/diagrams.test.ts („jeder Diagrammtyp“) in der CI bestanden · 7781cb225
- [x] Alle sieben C4-Sichten und Mermaid ergeben je ein eigenständiges SVG, zweimal gezeichnet gleich.
  - Beleg: test · tests/unit/shared/diagrams/diagrams.test.ts („zeichnet alle sieben Sichten“) in der CI bestanden · 7781cb225
- [x] Fehler nennen Stelle und Regel; Belege dürfen überall im Projekt liegen, aber nicht außerhalb.
  - Beleg: test · tests/unit/shared/diagrams/diagrams.test.ts („nimmt Belege überall im Projekt an“) in der CI bestanden · 7781cb225
- [x] Der Fokus hebt Teile hervor, ohne die Anordnung zu ändern.
  - Beleg: test · tests/unit/shared/diagrams/diagrams.test.ts („Fokus“) in der CI bestanden · 7781cb225

## Comments

- 2026-12-23: Umgesetzt. Typecheck, oxlint, `quality:change` und die betroffenen Unit-Tests (30687) sind lokal grün. Kriterien bleiben offen, bis die CI auf dem Commit grün ist.
- 2026-12-23: Die CI war auf 660a9cc0f ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51393888737)) und ee212cd72 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51414385882)) rot, Job „Probe Entfernen (interactions)“: `Systemkontext.vue(29,11): error TS2339: Property 'interactions' does not exist`. Der Clickdummy hing am Katalog der Erweiterung `interactions`; seit 57973ba91 nicht mehr.
- 2026-12-23: `CI grün` auf 7781cb225 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51431547614)). Er deckt Linux ab; macOS, Windows und das Paket liefen noch nicht.
- 2026-12-23: Entscheidung des Nutzers: Belege dürfen überall im Projekt liegen, auch beim Baustein `architecture` in der App.
- 2026-12-23: Nach dem Merge von `main` `CI grün` auf 873dc57f6 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51446582823), Linux, ganze E2E-Suite der ersten Stufe). `quality:change` ohne neuen Befund.
