---
stage: build
---

# 58: M15 · Schreibziel wählen und Grundkontext aktivieren

**What to build:** Im Chat zwischen Vorschlag, Auswahl, Bestätigung und Übermittlung unterscheiden.

**Type:** task

**Blocked by:** 75

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] D47 · Bei nativem Standard öffnet „+ Neue Session“ ohne Zwischendialog den bestehenden rechten Seitenbereich. Die Arbeitsstand-Detailseite bleibt sichtbar. Eingabefokus und „Teile deine Gedanken“ lösen keinen Anbieterauftrag aus. Terminal-Standard und erweiterte Optionen bleiben erhalten.
- [x] Name und Fassung des erlaubten Grundkontexts erscheinen als prüfbarer und entfernbarer Anhang. „Mit Kontext senden“ bestätigt und übermittelt ihn einmalig mit dem ersten Auftrag. Abbruch, leere Eingabe, Widerruf, geänderte Auswahl und mehrdeutige Worktree-Zuordnung verhindern ungeprüften Versand.
- [ ] D48 · Der Reiter „Sessions“ zeigt nur zugehörige Chats und Entwürfe mit verständlichem Titel, Agent, Arbeitskopie und Rolle. Auswahl öffnet die richtige Session direkt rechts. Wechsel zur Hauptansicht, leere Liste, Rückkehr und Neustart prüfen. Keine doppelte Session, keine erneute Übermittlung und kein Verlust offener Entwürfe.

- [x] Ticket vor Feature vor Branch oder Worktree vor letzter Verwendung vorschlagen. Gleichstand begründet zur Wahl stellen. Schnellstart ohne Zuordnung bleibt möglich.
- [x] Vorschau enthält nur freigegebene Ziele, Prioritäten, Entscheidungen, Aufgaben und Kurzfortschritt. Auswahl, Abbruch und Aktivierung allein senden nichts.
- [x] Erst der nächste ausdrücklich gesendete Auftrag übergibt die bestätigte Fassung. Geänderte Fassung oder Identität verlangt neue Bestätigung. Unklares Ergebnis löst keine Wiederholung aus.
- [ ] Ein Wechsel erhält Chatentwurf und höchstens ein Schreibziel. Der Editor zeigt rechts Prüfbedarf und Verlauf, der Chat die vollständige Kurzansicht. Wechsel zu Git, Terminal und Studio erhält Fokus und Entwürfe.

- [ ] D50 und D51 · Bei einem Wechsel von Projekt A zu B darf keine Eingabe an A gehen. Innerhalb von A den Chat einer anderen Arbeitskopie offen lassen. Den tatsächlichen Sessionordner direkt am Eingabefeld in Seitenbereich und Hauptansicht zeigen. Bei Abweichung die aktuelle Arbeitskopie ergänzen, ohne Ordnerwechsel oder Pflichtdialog.
- [x] D54 · Ursprung, aktuelle Zuordnung und verwendete Fassung getrennt prüfen. Vor Versand „Kontext angehängt“, bei entferntem Anhang „Hier gestartet · Ohne Kontext“, nach Versand „Verwendet · V…“. Beim Wechsel des Schreibziels die tatsächlich verwendete frühere Fassung belegen. Kein Verwendungsnachweis durch Öffnen oder Abbruch.

## Comments

Welle 2 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D06, D07, D10, D12, D19, D22, D31, D47, D48](../specs/m15-entscheidungen.md) · Dachkriterien 39.03, 39.09, 39.10, 39.11, 39.12

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 7 (3552a3fcd bis 7efa021a5, Merge des Feature-Branchs 233976155, Merge c371946ba), Prüfung am Ende. Offen für die Gesamtprüfung: Vorschlagsreihenfolge nach Ticket/Feature hat keinen Aufrufer; neuer Worktree mit Kontext nicht gebaut; E2E-Journey Route 03 fehlt (kein Fake-Nativanbieter im E2E); Fokus und Entwürfe beim Wechsel Git/Terminal/Studio nicht nachgewiesen; nativer Zweig in use-quick-start-here.ts ohne eigenen Test.

18.12.2026 · Gesamtprüfung: Nacharbeit: 7edf7e853 (Versand rechnet in `finally` ab, `storage` und `unsupported-version` nach dem Anbieter gelten als ungewiss, offene Verwendungen werden beim Öffnen abgerechnet: S-11/S-16/S-17; Abschnittsrechte vor `provider.start`, S-12; Sperren als `wrong-request` ohne Profilwechsel; genau ein Schreibziel je Session, S-21), 4d4f7c3ab (Rangfolge nach Ticket und Feature des Hauptbereichs, D10; „Schreibzugriff ruht“), 3f24f64d6 („Neue Session“ im Editorkopf). Offen: 58.1, kein Test für den Eingabefokus, E2E Route 03 fehlt (kein Fake-Nativanbieter im E2E). 58.3, Rückkehr, Neustart und Hauptansicht ohne Test. 58.7, Fokus und Entwürfe beim Wechsel zu Git, Terminal und Studio unbewiesen. 58.8, kein Test für A→B im selben Fenster (S-28). 58.9, „Früher zugeordnet · Ohne Kontext“ unerreichbar, alle Aufrufer setzen `origin: true` (S-30); nach Entfernen steht „Hier gestartet · Ohne Kontext“ nur im Reiter Sessions. Grenze: im Planmodus geht der Anhang ohne die Beschriftung „Mit Kontext senden“ mit. Von Hand: Schnellstart nativ, Wechsel Git/Terminal/Studio, Neustart mit offenem Anhang. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit zu 58.9 (S-30, Fixer H): c7056a407 und 5b6b31e93 bieten in der Session „Schreibziel wechseln“ an. Nach „Ohne Kontext“ heißt der Knopf „Arbeitsstand auswählen“, ein neuer Startort entsteht dabei nicht. Die Kette Start in A, Wechsel zu B, Entfernen zeigt A als „Hier gestartet“ und B als „Früher zugeordnet“. Tests: `work-context-sessions.node.test.ts`, `WorkContextSessions.test.ts`, `NativeContextTransmitted.test.ts`. 58.9 ist abgehakt. Zu N5 (Fixer G, 97748ffb4, 1d7fa0e3e): Ein Speicherfehler vor dem Start beim Anbieter gilt als abgelehnt, der Anhang bleibt; erst nach dem Start gilt der Ausgang als ungewiss (`settledAs(reply, handedOver)`). Tests: `gates.test.ts`, `sources.test.ts`, `continuations.test.ts`, `native-work-context.test.ts` (Route). Offen bleiben 58.1, 58.3, 58.7 und 58.8; 58.8 hängt an S-28: Die rechte Ansicht wird nicht je Projekt gemerkt. Ein Fenster zeigt ein Projekt, der Ordnerwechsel öffnet ein zweites Fenster; die Ansicht über das Schließen und Öffnen eines Fensters zu halten, braucht gespeicherten Zustand und ist eine Produktentscheidung. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.

19.12.2026 · S-28/S-75 gebaut (Nutzerentscheid „je Projekt merken“; fdaed2c93, b42f34282, f1a7ccb09, f598a971e, Merge 043d0710b): Die Wahl der rechten Seitenleiste (Session oder Shell) steht je Projekt in `right-sidebar.json`, Schlüssel ist der Pfad der Umgebung des Fensters aus dem Hauptprozess; beim Öffnen des Fensters kommt sie zurück, wenn die Session noch öffnbar und nicht schon in einem Feld ist bzw. die Shell noch läuft, sonst bleibt die Leiste leer. Studio-Folgen hat Vorrang. Tests: `right-sidebar-store.test.ts`, `app.test.ts`, `sidebar-memory.node.test.ts`, `right-sidebar-memory.test.ts`. Ungeprüft: echtes Schließen und Öffnen, Neustart (Shells kommen dann nicht zurück), E2E. Kriterien bleiben bis zum E2E- oder Live-Nachweis offen.
