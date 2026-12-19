---
stage: build
---

# 67: M15 · Markdown mit Vorschau sicher exportieren

**What to build:** Eine ausdrücklich ausgewählte Austauschfassung im richtigen Worktree schreiben.

**Type:** task

**Blocked by:** 64

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Vor der Anbindung Formatversion, Pfad und bedeutungsfreie stabile Kennungen dokumentieren. Überschriften dürfen umbenannt werden. Kennungen sind im Vergleich eingeklappt.
- [ ] Vorschau und Datei schließen private Inhalte, Zugangsdaten, interne Pfade, Rechte und ungewählte Auszüge aus. Auch die alte Vergleichsseite bleibt nach Entzug geschützt.
- [x] Zielwechsel, Linktausch, externe Änderung und Widerruf zwischen Vorschau und Bestätigung brechen den Schreibversuch ab. Ungewissen Ausgang vor Wiederholung abgleichen.
- [x] Verknüpfen, Abbrechen und Vorschau erzeugen keine Datei. Nur bestätigten Stand exportieren, nie automatisch stagen, committen oder pushen. Geänderte Fremdfassung bis zum Abgleich schützen.

## Comments

Welle 4 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D05, D15, D17, D26, D27, D29, D44](../specs/m15-entscheidungen.md) · Dachkriterien 39.36, 39.43

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

Welle 0 · Die [Dateiprüfung](../research/m15/48-projekt.md) trennt Versionsvergleich und Ersetzen. Einen konkurrierenden Wechsel genau dazwischen als Gegenprobe aufnehmen. Keine stillen Überschreibungen.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 9 (06cdc79ce bis e37f193e9, Merge des Feature-Branchs 2aafc520f, Merge 9da8fc586), Prüfung am Ende. Datei `.minimap/contexts/<id>.md`, Format 1 (`docs/arbeitsstaende-austausch.md`), Schemaschritt 12 (`exchanges`, nur Prüfsummen und Fassungen). Teilweise: Zugangsdaten im Eintragstext werden nicht erkannt; Wettlauf zwischen Prüfung und Umbenennen im echten Dateisystem nicht belegbar. Geschützte Datei ohne Ausweg bis 68.

18.12.2026 · Gesamtprüfung: Nacharbeit: 1266df31d (Austauschformat mit Prüfungen statt Casts), 9b19bf99f (Export und Import je Datei nacheinander, der zweite hält an, S-69), 3f24f64d6 (Hinweissatz `readable` im Markdown-Reiter entfernt). Offen: 67.2, Zugangsdaten und interne Pfade im Eintragstext werden nicht erkannt. Der Hinweissatz in der Vorschau entfällt (keine Erklärtexte, 85ef28482); der Nutzer hat das bestätigt, D29 und S-40 sind angepasst. Von Hand: Export in echtem Dateisystem mit Symlink (macOS, Linux), Zeilenenden. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit G zu 67.2: fa6a60dc1 schließt vor dem Export Einträge aus, deren Text Zugangsdaten, interne Pfade oder absolute Pfade außerhalb des Checkouts enthält (`sensitive-text.ts`). Ihre Kennungen bleiben zurückgehalten, nicht gelöscht. Die Vorschau sagt „Einträge ausgeschlossen · N mit Zugangsdaten · M mit internem Pfad“. Tests: `sensitive-text.test.ts`, `exchange.test.ts`, `WorkContextExchange.test.ts`. 67.2 bleibt offen: Titel werden nicht geprüft, Zugangsdaten oder Pfade in einem Titel gingen weiter in die Datei. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
