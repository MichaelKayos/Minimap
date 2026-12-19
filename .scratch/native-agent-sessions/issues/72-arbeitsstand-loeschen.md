---
stage: build
---

# 72: M15 · Löschen und Rücksicherung absichern

**What to build:** Endgültiges Löschen von Archivieren und Wiederherstellen trennen.

**Type:** task

**Blocked by:** 62, 64

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Umfang einschließlich Revisionen, Meilensteinen, offenen Beiträgen und Verknüpfungen vor Bestätigung zeigen. Abbruch ändert nichts. Keine automatische Löschung aufgrund des Alters.
- [x] Lokale Fassungen, Entwürfe, Rechte, Konflikte, Suchdaten und Vorschauen entfernen. Abhängige Ableitungen bereinigen oder sperren. Verspätetes Schreiben und Rücksicherung reaktivieren keine gelöschten Daten oder Rechte.
- [ ] Namen nur kurz in der lokalen Erfolgsmeldung zeigen. Andere Verweise zeigen danach „Quelle gelöscht“ ohne früheren Namen. Letzten Stand im Projekt ebenfalls prüfen.
- [x] Chats, Tickets, externe Dateien und Git-Verlauf bleiben bestehen. Separate Dateientfernung bestätigen. Grenzen externer Sicherungen und lokalen Platzbedarf dokumentieren.

## Comments

Welle 4 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D05, D13, D25, D38, D39, D45](../specs/m15-entscheidungen.md) · Dachkriterien 39.35

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

Welle 0 · Die [Gegenprobe mit einer älteren Sicherung](../research/m15/47-speicher.md) brachte den gelöschten Eintrag und das frühere Recht zurück. Vor Aktivierung gegen die aktuelle Generation prüfen. Ohne Nachweis höchstens isoliert öffnen.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 9 (8797320ad bis 9fe08c777, Merge des Feature-Branchs fca6bf05a, Merge c9b2f9b18), Prüfung am Ende. Schemaschritt 13. Löschplan mit Abdeckungstest über alle Tabellen mit Arbeitsstand-Bezug, Grabstein und `secure_delete`. Exportierte Dateien bleiben bestehen und werden im Umfangsdialog genannt. Offen: zurückgespielte Datenbankkopie wird nicht erkannt (ADR 0028 dokumentiert). Knopf neben dem Lebenszyklus statt hinter dem Zustandswort (Clickdummy).

18.12.2026 · Gesamtprüfung: Nacharbeit: 9b19bf99f (Merkdatei neben dem Bestand: eine ältere Kopie löscht Gelöschtes und widerruft Widerrufenes erneut, ADR 0028, `work-context-restore.test.ts`; gelöschter Stand verschwindet sofort aus der Worktree-Ansicht; verlorener Entwurf nur in fremden Fenstern gemeldet, S-62), 7edf7e853 („Quelle gelöscht“ an Übergaben), 3f24f64d6 („Endgültig löschen …“ im Menü am Zustandswort wie im Clickdummy). Offen: 72.2, die Vorschau von Export und Abgleich bleibt nach dem Löschen im Renderer stehen, bis man wegnavigiert (`work-context-exchange.ts` und `work-context-exchange-reconcile.ts` hören nicht auf das Löschereignis); Schreiben lehnt der Bestand ab. Die Rücksicherung selbst ist behoben. 72.1, kein Test mit alten Zeitstempeln, Platzbedarf nicht nachvollziehbar (S-60). 72.3, eine verknüpfte, nie gesendete Quelle verschwindet ohne „Quelle gelöscht“, der letzte Stand im Projekt ist nur beiläufig getestet. Offen außerhalb der Kriterien: Die Wiederanwendung nach einer Rücksicherung meldet sich nicht in der Oberfläche. Von Hand: echte Systemsicherung zurückspielen. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit H zu 72.1 und 72.2 (S-60, S-61): bab4861f4 leert beim Löschen, auch aus einem anderen Fenster, die Vorschauen von Export und Abgleich samt Ergebnissen, Entscheidungen und Kombinationstexten (`work-context-deletion.node.test.ts`). c59bfe9ca zeigt am Ende der Übersicht „Speicher“ mit Größe und, nach einer Rücksicherung, „Nach Rücksicherung erneut angewendet · n Stände gelöscht · m Freigaben widerrufen“. Tests: `work-context-restore.test.ts`, `work-context-deletion.test.ts` (Route), `WorkContextOverview.test.ts`, `store-info.node.test.ts`; dazu ein Test mit Zeitstempeln von vor sechs Jahren, nichts wird nach Alter gelöscht. 72.1 und 72.2 sind abgehakt. Offen bleibt 72.3: eine verknüpfte, nie gesendete Quelle verschwindet ohne „Quelle gelöscht“, der letzte Stand im Projekt ist nur beiläufig getestet. Grenzen: Die Zahlen nach der Rücksicherung sind nach einem Neustart der App weg. Der Ort für „Speicher“ steht nicht im Clickdummy und braucht eine Entscheidung. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
