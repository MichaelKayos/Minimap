---
stage: verify
---

# 11: Roadmap, Themen und Wochenrückblick prüfen

**What to build:** Unter `docs/ueberblick/` stehen eine Roadmap, Erklärdokumente und Wochenrückblicke in einem festen Format. `npm run ueberblick -- pruefen` nennt, was fehlt oder veraltet ist.

**Type:** task

**Status:** claimed

**Blocked by:** 10

**Anforderungen:** A3, A4, A5, A7

Plan: [Überblick behalten](../specs/ueberblick-behalten.md)

## Abnahmekriterien

- [x] Ein Vorhaben ohne Datum der Entscheidung heißt überall „Vorschlag“.
  - Beleg: test · tests/unit/scripts/ueberblick.test.ts („nennt ein Vorhaben ohne Entscheidung einen Vorschlag“) · d37aa5df6
- [x] `pruefen` meldet einen Verweis auf ein Epic, einen Bereich oder eine Datei, die es nicht gibt, mit Exit-Code 1.
  - Beleg: test · tests/unit/scripts/ueberblick.test.ts („meldet unbekannte Verweise …“, „meldet fehlende Angaben und Quellen“) · d37aa5df6
  - Beleg: manuell · falscher Verweis in der Roadmap: Exit-Code 1 · d37aa5df6
- [x] `pruefen` meldet ein Thema, dessen Quellen sich seit `revision` geändert haben, und die letzte Woche ohne Rückblick, ohne Exit-Code 1.
  - Beleg: test · tests/unit/scripts/ueberblick.test.ts („findet geänderte Quellen, auch in einem Ordner“) · d37aa5df6
  - Beleg: manuell · alte `revision` und fehlender Rückblick: beides gemeldet, Exit-Code 0 · d37aa5df6
- [x] Ein Unit-Test hält die eingecheckten Dokumente gültig.
  - Beleg: test · tests/unit/scripts/ueberblick.test.ts („hält die Dokumente unter docs/ueberblick/ gültig“) · d37aa5df6
- [x] Die Roadmap hat einen ersten Entwurf aus Epics und offenen Pull Requests.
  - Beleg: commit · `docs/ueberblick/roadmap.md` · d37aa5df6

## Comments

- 2026-12-24: gebaut in [PR 359](https://github.com/MichaelKayos/Minimap/pull/359). `CI grün` auf d37aa5df6 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51575920859)). Jedes Vorhaben der Roadmap ist noch ein Vorschlag; entscheiden kann nur der Nutzer.
