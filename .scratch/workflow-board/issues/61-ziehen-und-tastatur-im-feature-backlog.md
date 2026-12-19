# 61: Ziehen und Tastatur im Feature Backlog

**What to build:** Epics und Features lassen sich im Feature Backlog per Ziehen und per Tastatur ordnen, wie im Clickdummy aus Ticket 59; das schreibt die Listen aus Ticket 60.

**Type:** task

**Blocked by:** 59, 60

**Status:** claimed

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q104.

## Abnahmekriterien

- [ ] Ziehen an Epic-Karten, Features im geöffneten Epic und unter „Weitere Features“; bei aktiver Suche aus.
  - Prüfung: standard · E2E-Journey nach `docs/e2e-teststrategie.md` · studio
- [ ] „Nach oben“/„Nach unten“ im Kontextmenü, Alt+↑/↓ an der fokussierten Karte; Fokus bleibt.
  - Prüfung: standard · Komponententests · studio
- [ ] Eine Bewegung schreibt genau eine Liste; schreibt die Konfiguration nicht (geändert seit dem Lesen), springt die Karte zurück und der Grund steht als Wort.
  - Prüfung: review · Unit- und Komponententests · manual
- [ ] „lokal gespeichert“ neben der Reihenfolge, wenn es keine `.minimap/workflow.json` gibt.
  - Prüfung: standard · Komponententest · studio

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-19: Übernommen von implement-feature (workflow-board 60–62 mit always-on-agents 20), Zweig feature/workflow-board.
