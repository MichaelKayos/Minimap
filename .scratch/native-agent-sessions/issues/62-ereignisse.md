---
stage: verify
---

# 62: M15 · Technische Ereignisse eindeutig zuordnen

**What to build:** Verfügbare Ereignisse ohne Modellauftrag dem ursprünglichen Arbeitsstand zuordnen.

**Type:** task

**Blocked by:** 61

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Aufgabenabschluss, Tests beider Ausgänge, Dateien, Blocker, Commits, Merge, CI, Ticketstatus und Sessionbindungen mit Herkunft und Zeitpunkt prüfen. Unbekannte Ergebnisse nicht erfinden.
- [x] Doppelte und verspätete Meldungen nach Wechsel von A nach B wirken höchstens einmal auf A. Bei Pause nur vormerken, bei Rückkehr Übernahme oder Verwerfen anbieten.
- [x] Manuelle Prüfung, Sessionwechsel und Verdichtung verwenden dieselben Regeln. Gewöhnliche Antworten starten keinen weiteren Modellaufruf. Kein neuer CI-Abfragedienst.
- [x] Merge und Featureabschluss nennen Anlass sowie offene Bezüge. Nur Abschließen ändert den Zustand. Weiterarbeiten oder Später stellt dieselbe Frage ohne neuen Anlass nicht erneut.

## Comments

Welle 3 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D08, D09, D11, D30, D32, D35](../specs/m15-entscheidungen.md) · Dachkriterien 39.16, 39.26, 39.27, 39.40

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 8 (85fca8ec5 bis 395f7d255, Merges 342ef4f77 und 4124ec545, Merge 13e8347c1), Prüfung am Ende. Schemaschritt 11. Ticketstatus, Blocker und Featureabschluss aus dem Board-Snapshot (`board-facts.ts`, `board.watch.onSnapshot`), kein Polling. CI ohne Quelle; Verdichtung ohne eigenes Ereignis. Rückkehr zu früherem Statuswort und erneuter Featureabschluss erzeugen keinen neuen Fakt.

18.12.2026 · Gesamtprüfung: Nacharbeit: 1266df31d (Git-Referenzen in `head-commit` und `link-files` über einen Leser), 3f24f64d6 (Ereignisfragen über den Reitern, Fakten im Reiter Versionen). Offen: 62.1, CI, Sessionbindung und Aufgabenabschluss erzeugen keinen Fakt (keine Quelle); Merge nur aus einem einzelnen `gh pr merge` ohne `--auto`. Von Hand: Merge über `git merge` oder die GitHub-Oberfläche ergibt keinen Abschlussvorschlag. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit G zu 62.1: 7d9debc6a hält als Tests fest (`native-facts.test.ts`), dass `git merge`, zusammengesetzte Befehle, `echo gh pr merge`, `gh api …/merge` und `--auto` keinen Merge-Fakt erzeugen. 62.1 bleibt offen: CI, Sessionbindung und Aufgabenabschluss haben weiter keine Quelle, ein Fakt wird nicht erfunden. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.

19.12.2026 · 62.1, Quellen verdrahtet (58bc845ed, bf095b925, 15990e820, 31deb6ba1; Merge 8a242e310). CI: aus Minimaps eigener Rückmeldung zum Pull Request der Session (`gitAction` feedback, `ci-facts.ts`): ein gescheiterter Check gilt als gescheitert, bestanden nur bei vollständiger Liste mit allen Checks bestanden; dazu ein einzelnes `gh pr checks` des Agenten mit Exitcode 0. Kein neuer Abfragedienst. Sessionbindung: aus dem Wechsel des Schreibziels (`switching`, `binding-facts.ts`) mit dem Zeitpunkt der Zeile im Speicher, „Schreibziel“ und „Gelöst“. Aufgabenabschluss: das Laufende des Anbieters (`run`-Fakt), nur bei echtem Abschluss; Test sichert, dass Text oder Werkzeugereignisse keinen Abschluss erzeugen. Unbekannt bleiben: gescheiterte CI nur aus einem Agentenbefehl (Exitcode 1 auch bei Fehlern von `gh`), in eine Shell gewickelte Befehle, CI ohne Blick durch Minimap, Lösen durch Löschen eines Stands, Bindungen vor dieser Änderung. Tests: `ci-facts.test.ts`, `binding-facts.test.ts`, `native-observer.test.ts`, `native-facts.test.ts`, `events.test.ts`, `work-context-events.test.ts`; lokal 491 von 491 grün, Typprüfung, ESLint und Format sauber. Häkchen nach grünem CI-Lauf.
19.12.2026 · Nutzerentscheid: Eine erledigte Aufgabe im Arbeitsstand wird kein eigener Fakt; als Aufgabenabschluss gilt das Laufende des Anbieters.
19.12.2026 · 62.1 abgehakt nach CI grün auf 4149a6663. Alle Kriterien abgehakt; das Ticket geht in die Prüfspalte.
