# 38: M15 · Lange Gespräche gezielt verdichten

**What to build:** Im Kontext-Popover eine Verdichtung anbieten und ihren Verlauf nachvollziehbar machen.

**Type:** task

**Blocked by:** 37, 71

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Bei einer Verdichtung prüft Minimap den aktiven Arbeitsstand auf neue Informationen. Die Zusammenfassung ersetzt den gespeicherten Stand nicht. Für einzelne Änderungen gelten die Schreibrechte aus Ticket 39.
- [x] Beim Übergang in einen neuen Chat kann der Nutzer den Grundkontext vor der Übernahme prüfen und bestätigen. Zuvor nachgeladene Details werden nicht ungefragt mitgegeben.
- [x] Die Aktion prüft die tatsächliche Anbieterfähigkeit. Fehlt sie, führt ein eigener Weg zur bearbeitbaren Zusammenfassung für einen neuen Chat.
- [ ] Bei laufender Arbeit, offener Entscheidung oder Beobachterzugriff bleibt die Verdichtung gesperrt. Abbruch und unklare Antworten lösen keine automatische Wiederholung aus.
- [x] Zeitpunkt, Herkunft und verfügbare Vorher- und Nachherwerte bleiben nach einem Neustart sichtbar. Der lokale Gesprächsverlauf bleibt lesbar.

## Comments

Fachliche Abnahme für M15 gemäß [Umsetzungsplan](../specs/m15-plan.md). Fortsetzung aus 70 und native Verdichtung aus 71 getrennt prüfen. Die Abhängigkeit von 37 betrifft diese Endabnahme. 70 und 71 warten nicht auf die Schließung des Dach-Tickets.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gesamtprüfung: aus den Kindern abgehakt. 38.01 und 38.05 über 71.3, 38.02 über 70, 38.03 über 71.1; belegt nur mit Fake-Anbieter, beide echten Adapter melden Auftrag und Abschluss als `unsupported`. Offen: 38.04, 71.2 offen (S-53: manuelle Entscheidung, heuristische Doppelerkennung). Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft.

19.12.2026 · Nacharbeit G zu 38.04 (S-53, 08848d355): Nach einem Verdichtungsauftrag gibt es keine automatische Freigabe und keine Wiederholung. Der Nutzer wählt „Erneut anfordern“ oder „Als erledigt markieren“; der Fake zählt genau eine Anforderung. 38.04 bleibt offen, weil 71.2 offen ist (heuristische Doppelerkennung, kein echter Anbieterbeleg). Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
