---
stage: build
---

# 51: M15 · Zugriffe und Widerruf zentral prüfen

**What to build:** Eine gemeinsame Prüfung für Abschnitt, Rolle, Empfänger, Zweck und Zeitpunkt bereitstellen.

**Type:** task

**Blocked by:** 46, 50

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Privat sperrt jede Weitergabe. Nur lesen sperrt Vorschläge. Vorschlagen ändert keinen Inhalt. Bearbeiten lässt eine bestehende Bestätigungspflicht intakt.
- [x] Wiederöffnen nur bei gleicher Session, Instanz, Agent und Konto. Dauerrechte erlauben ausschließlich Lesen für den bestätigten Agenten und dasselbe Konto.
- [ ] Widerruf während einer offenen Vorschau wirkt vor der nächsten Aktion auch auf Meilensteine, Listen, Suche und Vergleiche. Eine alte Version stellt keine Rechte wieder her.
- [x] Schreibziel und zusätzliche Quelle mit denselben Abschnittsrechten prüfen. Die Quelle bleibt schreibgeschützt. Einstellungen anderer Stände bleiben unverändert.

## Comments

Welle 1 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D03, D17, D19, D20, D21, D25, D28, D29](../specs/m15-entscheidungen.md) · Dachkriterien 39.22, 39.23, 39.24, 39.25, 39.50, 39.51, 39.52

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

Welle 0 · Die [Anbieterprüfung](../research/m15/46-anbieter.md) belegt keine Identität von Unteragenten oder externen Terminals allein über die native Kontobindung. Unklare Bindungen bleiben gesperrt. Wiederhergestellte Freigaben nicht ungeprüft aktivieren.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

17.12.2026 · Gebaut in Welle 3 (158151566 bis b46db9b0f), Prüfung am Ende. Die Route erteilt noch keine Dauerrechte, weil die Bindung keinen ausgewählten Agenten nachweist (Forschung 46). Suche, Vergleich, Meilensteine und Export sind nur über `check` belegt, ihre Tickets reichen `as` in die eigene Transaktion. `setSectionRight` ersetzt die ganze Zeile: 54 gibt `confirm` mit.

18.12.2026 · Gesamtprüfung: Nacharbeit: 9b19bf99f (ältere Bestandskopie wendet Löschungen und Widerrufe erneut an, ADR 0028, `work-context-restore.test.ts`), 7edf7e853 (Abschnittsrechte unmittelbar vor der Übergabe, S-12; Sperren ohne Profilwechsel), 3f24f64d6 (Freigabenansicht nach Clickdummy). Offen: 51.2, Dauerrechte sind in der App nicht erteilbar (Route lehnt `durable` ab) und Agent gleich Instanz gleich `providerId`; 51.3, eine Suche gibt es nicht, Meilenstein und Vergleich sind für Agenten nur auf Dienstebene belegt. Von Hand: Rücksicherung einer echten Systemsicherung (Dateiversionsverlauf, Time Machine). Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit G zu 51.2: a5db80db3 macht ein Dauerrecht erteilbar und widerrufbar. Es ist nur lesend und gilt nur für Agent und Konto einer Session, die in diesem Fenster gebunden ist. Die Freigabenansicht bietet „Dauerhaft lesen erlauben“ an einer aktiven Sessionfreigabe. Tests: `work-contexts.test.ts` (Route), `WorkContextBrief.test.ts`, `sections.node.test.ts`. 51.2 bleibt offen: Der gewählte Agent ist nicht nachgewiesen, Agent gleich `providerId` (Forschung 46). Ohne diesen Nachweis ist „bestätigter Agent“ nicht erfüllt. 51.3 ist unverändert offen. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.

19.12.2026 · 51.2 abgehakt. Nutzerentscheid: Als bestätigter Agent gilt der Hauptagent des Anbieters mit seinem Konto. Native Sessions starten versiegelt (`--safe-mode`, `--setting-sources ''`); eine Bindung kennt nur Session, Anbieter, Konto und Thread, Agentenprofile laufen nicht als native Session. Ein wählbares Profil mit Fingerabdruck wäre ein eigenes Feature außerhalb von M15. Belege: `access.test.ts` („Wiederöffnen nur bei gleicher Session, Instanz, Agent und Konto“, „Dauerrechte erlauben ausschließlich Lesen …“), `work-context-sessions.test.ts` (`identity-changed`), Route und Ansicht aus a5db80db3. 51.3 bleibt offen; das Ticket bleibt in der Bauspalte.
