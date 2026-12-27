---
stage: build
---

# 71: M15 · Native Verdichtung steuern und protokollieren

**What to build:** Beobachtung, Auftrag und Abschluss getrennt behandeln und je Anbieter nachweisen.

**Type:** task

**Blocked by:** 70

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ohne gesicherte Auslösefähigkeit steht die bestätigte Fortsetzung bereit. Laufende Arbeit, offene Entscheidung und Beobachterrolle sperren den nativen Auftrag.
- [ ] Manuell gestartete und vom Anbieter gemeldete Verdichtungen eindeutig zuordnen. Doppelte Abschlussmeldung, Abbruch und Verbindungsabbruch lösen keinen zweiten Auftrag aus.
- [x] Bisherigen Arbeitsstand nach seinen Rechten prüfen. Keine Zusammenfassung ersetzt ihn. Lokaler Verlauf, Zeitpunkt, Herkunft und verfügbare Vorher- und Nachherwerte überstehen Neustart.
- [x] Fehlende Folgemessung ist unbekannt. Für jede zugesagte Kombination echte autorisierte Nachweise oder dokumentierte offene Lücke vorlegen.

## Comments

Welle 4 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D08, D09, D18, D40, D41](../specs/m15-entscheidungen.md) · Dachkriterien 38.01, 38.03, 38.04, 38.05

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 10 (a083aa173 bis 96c783b3b, Merge c74c227d0), Prüfung am Ende. Drei getrennte Fähigkeiten; kein echter Anbieter meldet Beauftragen oder Abschluss, Beobachten ist bei Claude und Codex unbestätigt – im echten Betrieb zeigt der Block „Native Verdichtung nicht verfügbar“, weiter über 70. Protokoll im nativen Sessionbestand. Belege je Anbieter in `research/m15/46-anbieter.md`. Offen: wann ein unklares Ergebnis nicht mehr sperrt; Doppelerkennung heuristisch.

18.12.2026 · Gesamtprüfung: Nacharbeit: 4d4f7c3ab (Protokoll ohne Prozent aus Schätzung, „Ausgang unklar · Keine automatische Wiederholung“, S-53/S-47). Offen: 71.2, die Doppelerkennung ist heuristisch, eine manuelle Entscheidung nach unklarem Ausgang fehlt (S-53), kein echter Beleg. 71.4 ist als dokumentierte Lücke erfüllt (`research/m15/46-anbieter.md`), kein Anbieter liefert Auftrag oder Abschluss. Von Hand: echte Verdichtung je Anbieter, sobald eine Fähigkeit belegt ist. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit G zu S-53: 08848d355 gibt nach einem Verdichtungsauftrag mit Ausgang `completed` den Stand nicht mehr selbst frei. Der Nutzer wählt „Erneut anfordern“ oder „Als erledigt markieren“ (`native.compact-again`, `native.compaction-done`). Die Statuszeile sagt „Keine automatische Wiederholung“. Der Fake-Anbieter zählt genau eine Anforderung. Tests: `native-compaction.test.ts` (main, Route, shared), `NativeCompaction.test.ts`, `native-compaction-view.node.test.ts`. 71.2 bleibt offen: Die Zuordnung manuell gestarteter und vom Anbieter gemeldeter Verdichtungen ist weiter heuristisch (Doppelerkennung), und es gibt keinen echten Anbieterbeleg. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
