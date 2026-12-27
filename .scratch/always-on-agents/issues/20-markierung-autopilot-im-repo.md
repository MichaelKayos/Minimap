---
stage: verify
---

# 20: Markierung „Autopilot“ im Repo

**What to build:** Ein Feature ist für den Autopilot markiert durch `autopilot: true` in seiner `spec.md`; der Wächter holt nur Tickets markierter Features, und eine alte lokale Auswahl lässt sich einmal ins Repo übernehmen.

**Type:** task

**Status:** claimed

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q85, Q86, Q93, Q105, Q109.

## Abnahmekriterien

- [x] `autopilot` wird aus der Frontmatter der `spec.md` gelesen (Valibot, ungültig = aus) und über den Schreibweg der Spec gesetzt und entfernt, ohne andere Schlüssel zu ändern; `docs/agents/issue-tracker.md` beschreibt das Feld.
  - Prüfung: standard · Unit-Tests für Lesen, Setzen, Entfernen, Erhalt fremder Schlüssel · manual
- [x] Der Wächter holt nur Tickets markierter Features; ohne markiertes Feature holt er nichts. Laufende, hängengebliebene und blockierte Tickets zeigt die Warteschlange weiter unabhängig von der Markierung (Q51, Q57, Q61).
  - Prüfung: standard · Unit-Tests der Warteschlange · manual
- [x] Ein Befehl „Alle Features des Epics“ setzt oder entfernt die Markierung aller Features eines Epics.
  - Prüfung: standard · Unit-Test · manual
- [x] Umzug: Gibt es eine lokale Auswahl (alte Regel Q3), liefert der Zustand des Autopilots ein Angebot; „übernehmen“ markiert diese Features und löscht die lokale Auswahl. Die Auswahl „alle Features“ ohne Liste gilt als keine Auswahl.
  - Prüfung: review · Unit-Tests, Wiederherstellung bei gescheitertem Schreiben · manual

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-19: Übernommen von implement-feature (workflow-board 60–62 mit always-on-agents 20), Zweig feature/workflow-board.

2026-12-19: Gebaut in Welle 1 (7e76b3a57, 5b824e3e1, fc6ffe4d4), zusammengeführt in feature/workflow-board; Prüfung am Ende.

2026-12-19: Fertig gebaut mit implement-feature, Zweig feature/workflow-board, Entwurf #262 in den Zweig von #125. CI grün auf 144676865 (Lauf 50510618197; E2E-Fall „Die Leiste anpassen“ beim ersten Lauf gescheitert, im Wiederholungslauf bestanden: Flake, nicht in diesem Bereich). quality:change gegen den Zweigstart ohne neuen Befund (eine Stil-Warnung danach behoben). Drei Durchsichten (Kriterien, Zusammenspiel, Konventionen), P1 und P2 behoben. Offen bis always-on-agents/28: Der alte Dialog „Autopilot“ zeigt und speichert noch die lokale Auswahl, die der Wächter nicht mehr liest; das Angebot zum Übernehmen hat noch keine Oberfläche. Wer „Alle Features“ eingestellt hatte, bekommt nichts geholt, bis Features markiert sind. #125 erst nach 28 aus dem Entwurf nehmen.
