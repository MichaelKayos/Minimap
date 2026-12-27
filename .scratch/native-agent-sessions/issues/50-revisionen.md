---
stage: build
---

# 50: M15 · Parallele Änderungen verlustfrei sichern

**What to build:** Einträge, Revision, Herkunft, Historie und Konflikte gemeinsam sichern.

**Type:** task

**Blocked by:** 49

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Zwei Fenster ergänzen verschiedene Einträge auf derselben Basis. Beide bleiben nach Neustart mit Urheber, Zeitpunkt und Quellsession erhalten.
- [x] Widerspruch sowie Löschen gegen Bearbeiten sichern beide Fassungen. Ein offener Nutzerentwurf bleibt bei fremder Änderung und verzögertem Speichern erhalten.
- [x] Doppelte Vorgangs-ID mit gleichem Inhalt wirkt einmal, abweichender Inhalt wird abgewiesen. Fehler nach dem Schreiben führt zum Abgleich ohne doppelte Revision.
- [ ] Absturz, Speicherfehler und Fensterschluss mit ungesichertem Text prüfen. Letzte bestätigte Fassung bleibt lesbar, Entwurf wird gesichert oder ausdrücklich verworfen.

## Comments

Welle 1 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D04, D13, D23](../specs/m15-entscheidungen.md) · Dachkriterien 39.29, 39.32, 39.34

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

17.12.2026 · Gebaut in Welle 2 (dc2b8e553 bis b59b52afa), Prüfung am Ende. Echtes Fenster schließen und Beenden nur per E2E belegt. Entwürfe eines zweiten Fensters bleiben gespeichert, angeboten wird bisher nur der jüngste (Anschluss in 53).

18.12.2026 · Gesamtprüfung: Nacharbeit: 9b19bf99f (Entwürfe zweier Fenster überschreiben sich nicht, `stale` mit eigener ID weiter; Sichern je Stand nacheinander; `work-context-drafts.test.ts`, `work-context-drafts.node.test.ts`), 7edf7e853 (Editor je Stand neu). Offen: 50.4, Fensterschluss und Beenden mit ungesichertem Text nur in Unit-Logik belegt, keine E2E. Grenze: Die Route vermerkt bei Fensterschreibvorgängen keine Quellsession (nur Agentenpfad). Von Hand: zwei echte Fenster auf einem Stand, Schließen mit ungesichertem Entwurf. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).
