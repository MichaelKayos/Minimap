---
stage: verify
---

# 10: Kommando `npm run ueberblick`

**What to build:** Ein Kommando sagt, wo das Projekt steht, was neu ist, was auf den Nutzer wartet und wie weit die Roadmap ist, ohne die App und ohne ein Sprachmodell.

**Type:** task

**Status:** claimed

**Blocked by:** –

**Anforderungen:** A1, A2, A4

Plan: [Überblick behalten](../specs/ueberblick-behalten.md)

## Abnahmekriterien

- [x] Ohne Angabe zeigt es je Vorhaben der Roadmap und je Epic den Stand: gemergt in den letzten 14 Tagen, offene Pull Requests mit Stufe, Tickets je Spalte.
  - Beleg: test · tests/unit/scripts/ueberblick.test.ts („Stand“) · d37aa5df6
- [x] `neu --seit <Datum oder Ref>` nennt jeden Merge seitdem mit Titel und einem Absatz, geordnet nach Epic.
  - Beleg: test · tests/unit/scripts/ueberblick.test.ts („Lesen“) · d37aa5df6
  - Beleg: manuell · `npm run ueberblick -- neu`: ein Satz je Merge, der ganze Absatz mit `--json` · d37aa5df6
- [x] `entscheidungen` nennt, was auf den Nutzer wartet: unentschiedene Vorhaben, Pull Requests im Review, blockierte Pull Requests und offene Rückfragen.
  - Beleg: test · tests/unit/scripts/ueberblick.test.ts („nennt, was auf den Nutzer wartet“) · d37aa5df6
- [x] Zwei Läufe auf demselben Stand geben dasselbe aus; ohne GitHub läuft es weiter und sagt, was fehlt.
  - Beleg: manuell · zwei Läufe byte-gleich; ohne Anmeldung bei GitHub Exit-Code 0 und „GitHub nicht erreichbar: offene Pull Requests fehlen.“ · d37aa5df6
- [x] `--json` gibt dieselben Daten für Skills und Agenten aus.
  - Beleg: manuell · `entscheidungen --json` gelesen · d37aa5df6

## Comments

- 2026-12-24: gebaut in [PR 359](https://github.com/MichaelKayos/Minimap/pull/359). `CI grün` auf d37aa5df6 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51575920859)). `npm run quality:change` ohne neuen Befund (auf a7746eb23).
- Abweichung: `neu` zeigt im Text nur den ersten Satz je Merge, weil der ganze Absatz in der Erprobung zu lang war.
- Ein erster CI-Lauf war rot (`Coverage und fallow`: drei zu verzweigte Funktionen, [Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51568866947)); in d37aa5df6 aufgeteilt.
