---
stage: build
---

# 63: M15 · Weitere Quellen gezielt und nur lesend verwenden

**What to build:** Mehrere Quellen je Session mit Ziel, Projekt, Versionswahl und Verwendungsnachweis anzeigen.

**Type:** task

**Blocked by:** 60

**Status:** ready-for-agent

## Abnahmekriterien

- [x] A ist einziges Schreibziel, B dynamisch und C projektfremd fest. Quellenauswahl gewährt keine Dateirechte oder transitiven Zugriffe. Fremde Zielsession explizit wählen.
- [x] Verknüpft, erstmals freigegeben, verwendet und widerrufen unterscheiden. Die verwendete V3 bleibt belegt, V4 erst nach tatsächlichem Nachladen ausweisen.
- [ ] Detaillierte Anforderungen, Entscheidungen, verworfene Ansätze, Tests und Dateiverweise einzeln nachladen. Gesprächsauszüge sind in M15 keine Quelle (N3). Abgeschlossener Quellstand bleibt abgeschlossen.
- [x] Feste Version nach Entzug erneut anfordern. Alter Inhalt bleibt gesperrt. Aktive Quellen dynamisch und übrige fest vorbelegen, spätere Zustandswechsel lassen die Wahl intakt.

- [x] D54 · Eine lediglich verknüpfte Wissensquelle von tatsächlich nachgeladener V1 unterscheiden. Widerruf sichtbar machen und eine spätere Änderung des Stands nicht rückwirkend als frühere Nutzung ausweisen.

## Comments

Welle 3 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D07, D12, D14, D19, D25, D31, D33](../specs/m15-entscheidungen.md) · Dachkriterien 39.04, 39.05, 39.06, 39.07, 39.08, 39.13, 39.41

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 7 (4e57f673c bis 5d58174b6, Merges des Feature-Branchs 6ba5b4c7e und 553b6c7fc, Merge 0bf09de44), Prüfung am Ende. Quellen hängen über `chainGates` hinter dem Grundkontext aus 58 am Versand (Grenze 8 Anhänge auf der Endliste). Gesprächsausschnitte als Quelle nicht modelliert (nur Abschnitte). Ende-zu-Ende mit beiden echten Gates nur über Typcheck belegt.

18.12.2026 · Gesamtprüfung: Nacharbeit: 1266df31d (Quellenauswahl mit `preparedSchema`), 4d4f7c3ab („Nur lesen“ an jeder Quelle, S-32; „Zugriff widerrufen“ für heute private Abschnitte, S-37), 7edf7e853 (Werkzeug lädt genau die bestätigte Fassung und belegt sie, S-33/S-80, `sources.test.ts`; Fenster erfahren jede Abrechnung, `work-context-settled.test.ts`; ein Schreibziel je Session, S-21). Offen: 63.3, Gesprächsauszüge als Quelle sind nicht modelliert (D07, S-39, Spec-Klärung). Von Hand: projektfremde Quelle mit echtem Agentenprozess (Dateizugriff). Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit G zu N5 (97748ffb4, 1d7fa0e3e): Ein Speicherfehler vor dem Start beim Anbieter gilt auch beim Nachladen von Quellen als abgelehnt, der Anhang bleibt; nach dem Start gilt der Ausgang als ungewiss. Test: `sources.test.ts`. 63.3 bleibt unverändert offen. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
