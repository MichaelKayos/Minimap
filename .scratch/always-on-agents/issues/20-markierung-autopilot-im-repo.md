# 20: Markierung „Autopilot“ im Repo

**What to build:** Ein Feature ist für den Autopilot markiert durch `autopilot: true` in seiner `spec.md`; der Wächter holt nur Tickets markierter Features, und eine alte lokale Auswahl lässt sich einmal ins Repo übernehmen.

**Type:** task

**Status:** claimed

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q85, Q86, Q93, Q105, Q109.

## Abnahmekriterien

- [ ] `autopilot` wird aus der Frontmatter der `spec.md` gelesen (Valibot, ungültig = aus) und über den Schreibweg der Spec gesetzt und entfernt, ohne andere Schlüssel zu ändern; `docs/agents/issue-tracker.md` beschreibt das Feld.
  - Prüfung: standard · Unit-Tests für Lesen, Setzen, Entfernen, Erhalt fremder Schlüssel · manual
- [ ] Der Wächter holt nur Tickets markierter Features; ohne markiertes Feature holt er nichts. Laufende, hängengebliebene und blockierte Tickets zeigt die Warteschlange weiter unabhängig von der Markierung (Q51, Q57, Q61).
  - Prüfung: standard · Unit-Tests der Warteschlange · manual
- [ ] Ein Befehl „Alle Features des Epics“ setzt oder entfernt die Markierung aller Features eines Epics.
  - Prüfung: standard · Unit-Test · manual
- [ ] Umzug: Gibt es eine lokale Auswahl (alte Regel Q3), liefert der Zustand des Autopilots ein Angebot; „übernehmen“ markiert diese Features und löscht die lokale Auswahl. Die Auswahl „alle Features“ ohne Liste gilt als keine Auswahl.
  - Prüfung: review · Unit-Tests, Wiederherstellung bei gescheitertem Schreiben · manual

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-19: Übernommen von implement-feature (workflow-board 60–62 mit always-on-agents 20), Zweig feature/workflow-board.
