# 37: M15 · Kontextverbrauch im Chat nachvollziehen

**What to build:** Den bestehenden Kontextkreis für Codex und Claude Code um eine nachvollziehbare Aufschlüsselung erweitern.

**Type:** task

**Blocked by:** 65

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Arbeitsstand ist im Popover als eigene Quelle erkennbar. Grundkontext und nachgeladene Inhalte sind unterscheidbar. Der zusätzliche Tokenverbrauch wird ausgewiesen, soweit bestimmbar. Schätzungen und fehlende Werte sind gekennzeichnet.
- [x] Das Popover zeigt je Modell den gemeldeten Verbrauch und die verfügbare Kapazität. Fehlende Werte bleiben als unbekannt erkennbar, Schätzungen sind gekennzeichnet.
- [ ] Anweisungen, Skills, Dateien und Gesprächsanteile sind nach Herkunft unterscheidbar. Entfernen betrifft nur noch nicht gesendete Inhalte.
- [ ] Bei Modellwechsel, Wiederanbindung und schmalem Feld stimmen Anzeige und Tastaturbedienung. Tests decken beide Anbieter mit und ohne Messwerte ab.

## Comments

Fachliche Abnahme für M15 gemäß [Umsetzungsplan](../specs/m15-plan.md). 52 liefert die modellbezogene Anzeige, 65 ergänzt die belegten Quellen. Beide Ergebnisse gemeinsam gegen D40 und D41 prüfen.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gesamtprüfung: aus den Kindern abgehakt. 37.02 über 52.1. Offen: 37.01, Spec-Klärung S-48 (65.2 offen); 37.03, 52.3 offen (keine Aufteilung durch einen Anbieter); 37.04, 52.4 offen (schmales Feld, beide echten Anbieter). Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft.

19.12.2026 · Aus den Kindern abgehakt: 37.01 über 65.2 (96ab3018c, N4: Übermittelt, Belegt und Abgerechnet als drei getrennte benannte Werte, fehlende Werte „Unbekannt“, kein Hinweissatz). Offen bleiben 37.03 (52.3, keine Aufteilung durch einen Anbieter) und 37.04 (52.4, schmales Feld bei beiden echten Anbietern). 65.3 ist weiter offen. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
