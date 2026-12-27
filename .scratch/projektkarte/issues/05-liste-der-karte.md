---
stage: verify
---

# 05: Liste der Karte

**What to build:** Der Umschalter Karte | Liste auf der Seite Projektkarte; die Liste ist eine Baumtabelle (Idee › Feature › Ticket › Session › abgezweigte Session, Worktree und Pull Request als Spalten) mit derselben Auswahl wie die Karte.

**Type:** task

**Plan:** Entscheidung 17 der [Spec](../spec.md); `prototype/projektkarte/KarteListe.vue`.

**Blocked by:** 04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `role="treegrid"` mit einem Tabstopp: hoch und runter durch die Zeilen, rechts auf oder hinein, links zu oder hinaus, Enter wählt; Ebene und auf/zu werden angesagt.
  - Prüfung: critical · Komponententest: Rollen, `aria-level`, `aria-expanded`, Tasten · manual
  - Beleg: test · ProjectMap.test.ts prüft Tabstopp, Baumebenen, Pfeile und die Auswahl per Tastatur. · e7740eee5
- [x] Auswahl und Zoom gelten in Karte und Liste gleich; der Umschalter ist gemerkt je Ordner.
  - Prüfung: standard · Wechsel mit gewählter Session · studio
  - Beleg: test · Die Auswahl einer tiefen Zeile schaltet beim Rückweg auf Nah. Die Einstellung der Ansicht ist pro Umgebung getrennt. · e7740eee5
- [x] Gefaltetes wie auf der Karte („12 erledigt“, „n beendet“, „n verworfen“).
  - Prüfung: standard · Lastdaten · studio
  - Beleg: test · Die Baumtabelle erhält Zähler und ausgeblendete Arbeitsstände. Bei 150 Sessions und 24 Bahnen bleiben die dargestellten Kennungen stabil. · e7740eee5

## Comments

21.12.2026 · [CI für e7740eee5 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50875348521) einschließlich Unit-Tests, Linux-E2E, Coverage und fallow. [Prüfprotokoll](../../studio-ecs/research/blocker-292.md). Im lokalen Gesamtcheck bestanden 23.600 Tests, der Lint-Schritt auf dem Vorabstand meldete „components/no-switch“ und „e2e/named-selectors“. Beide Stellen sind korrigiert, der vollständige Lint-Nachlauf, Build, Budget und das Änderungs-Audit bestanden. Keine persönliche Abnahme vorweggenommen.

- Manuelle Prüfung durch den Nutzer nach dem Bau: ein Durchgang mit VoiceOver oder NVDA.

- 2026-12-20: Aus dem Grilling (Entscheidung 17).
- 2026-12-20: Übergabe an den Autopilot.
