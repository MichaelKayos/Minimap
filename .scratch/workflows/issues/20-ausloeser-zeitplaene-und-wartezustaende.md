---
stage: verify
---

# 20: Auslöser, Zeitpläne und Wartezustände

**What to build:** Manuelle, Ticket-, Feature-, Datei-, Git-, Zeit- und Abschlussereignisse sind getrennt konfigurierbar. Nur lokal aktivierte veröffentlichte Fassungen starten automatisch.

**Type:** task

**Blocked by:** 14, 16

**Status:** ready-for-agent

[Entscheidungen](../spec.md) · Q43–45, Q70–72, Q79 · [Lieferplan](../specs/umsetzung.md) · [Freigegebener Entwurf](../prototype/workflows/clickdummy.html)

## Abnahmekriterien

- [x] Manuelle, Ticket-, Feature-, Datei-, Git-, Zeit- und Abschlussereignisse sind getrennt konfigurierbar. Nur lokal aktivierte veröffentlichte Fassungen starten automatisch.
- [x] Persönliche und zugewiesene Ausführung prüfen Zuständigkeit. Verpasste Termine bieten vier Strategien und zeigen vor dem Nachholen die betroffenen Termine.
- [x] Duplikate und rekursive Ereignisse werden abgefangen. Dauerhaftes Warten belegt keine Session. Relevante externe Änderungen pausieren die Aktivierung.
- [x] Automatisierte Tests belegen den Erfolgsfall und mindestens einen Fehler- oder Grenzfall der beschriebenen Funktion.

## Comments

12.12.2026 · bc8d7ca3e, 0ebb24cc4, 9edeea0bf, 8165fe7f6, af890e306 · gebaut in Welle 7, Prüfung am Ende.

12.12.2026 · Erster gemeinsamer Lauf `npm run check` fehlgeschlagen (3f31b3abb). Der Ergebnistyp und die IPC-Registrierung sind in 1a34cf122 und e072c6e13 korrigiert. Die beiden Zeitüberschreitungen in der Inbox ließen sich einzeln nicht reproduzieren (21 von 21 Tests bestanden).

```text
FAIL |node| tests/unit/main/ipc/routes/coverage.test.ts
TypeError: Cannot read properties of undefined (reading 'withBackgroundLease')
FAIL |lint| tests/lint/ergebnisformen.test.ts
AssertionError: Neuer Abweichler: dem Muster folgen. Umgebauter: aus OLD_FORMS streichen.: expected [ 'AssistantResult', …(20) ] to deeply equal [ 'CanvasSaveResult', …(19) ]
FAIL |node| tests/unit/main/agent-inbox/delivery-crash.test.ts (after-queued, torn-completed)
AssertionError: expected '' to contain 'Persistenzgrenze erreicht'
Test Files  3 failed | 804 passed (807)
Tests  3 failed | 9253 passed | 36 skipped (9292)
```

12.12.2026 · Zweiter gemeinsamer Lauf `npm run check` fehlgeschlagen (e2f5e337d). Die vorherigen Fehler traten nicht erneut auf. Die erste typbasierte ESLint-Prüfung überschritt ihre Zeitgrenze.

```text
FAIL |lint| tests/lint/typbasiert.test.ts:53:17
TestTimeoutError: Test timed out in 120000ms.
Test Files  1 failed | 813 passed (814)
Tests  1 failed | 9324 passed | 34 skipped (9359)
```

12.12.2026 · Dritter gemeinsamer Lauf `npm run check` fehlgeschlagen (23af981ba). Keine erneute Abweichung im typbasierten Test. Zeitgrenzen und Wartebedingungen werden unverändert noch einmal ohne parallele E2E geprüft.

```text
FAIL |lint| tests/lint/offene-dialoge.test.ts
TestTimeoutError: Test timed out in 30000ms.
FAIL |dom| tests/unit/renderer/src/components/frame/EnvironmentView.drawer.test.ts:276:23
AssertionError: expected null not to be null
FAIL |node| tests/unit/main/workflow/templates.test.ts (2 Tests)
FAIL |node| tests/unit/main/workflow/workflow.test.ts (1 Test)
TestTimeoutError: Test timed out in 5000ms.
Test Files  4 failed | 810 passed (814)
Tests  5 failed | 9320 passed | 34 skipped (9359)
```

12.12.2026 · Vierter Lauf `npm run check` nach erneutem Fehler beim Warten auf die Workspace-Auswahl vorzeitig beendet. Isoliert mit einem Worker bestanden danach alle 97 Tests der sechs betroffenen Dateien im Ausgangsstand und im Arbeitszweig.

```text
FAIL |dom| tests/unit/renderer/src/components/frame/EnvironmentView.drawer.test.ts
× öffnet den Workspace-Umschalter aus einem Feld vor dessen Tastaturbehandlung
```

13.12.2026 · Fünfter Lauf `npm run check` mit einem Worker. Alle ausgeführten Tests grün. Vitest konnte sechs Testdateien nicht starten. Separater Nachlauf aller sechs Dateien erfolgreich (46 Tests).

```text
Error: [vitest-pool]: Failed to start threads worker for test files
FolderSwitcher.test.ts, EmptyPane.test.ts, InboxProfileDialogs.test.ts, NewTicketImages.test.ts, SidePanel.test.ts, ArchiveList.test.ts
Caused by: Error: [vitest-pool-runner]: Timeout waiting for worker to respond
Test Files  808 passed (808)
Tests  9279 passed | 34 skipped (9313)
Errors  6 errors
```

13.12.2026 · Nach dem erfolgreichen Prüflauf auf 0008f290e und den letzten Korrekturen in 417ac099d und 621acdfcd überschritten zwei Tests im Einrichtungsdialog die Zeitgrenze. `npm run check` auf da525ed96 fehlgeschlagen.

```text
FAIL |dom| tests/unit/renderer/src/components/setup/ProjectSetup.test.ts
× öffnet den Dialog mit dem Knopf und schließt ihn wieder
× blendet den Hinweis sofort aus und meldet es dem Hauptprozess
TestTimeoutError: Test timed out in 5000ms.
Test Files  1 failed | 822 passed (823)
Tests  2 failed | 9377 passed | 34 skipped (9413)
```

13.12.2026 · Auf `da525ed96` bestanden `npm run check` (9.379 bestanden, 34 übersprungen, 823 Testdateien) und `npm run quality:change -- --base d255e9ffb`. Fake-E2E in drei Gruppen vollständig bestanden (217 Fälle). Gruppe 1 nach Wiederholung wegen Fensterstart. Die ungeteilten Läufe waren instabil. [Prüfprotokoll](../specs/pruefung.md).

Von Hand prüfen · Einen lokal freigegebenen Auslöser in einem Testordner aktivieren, deaktivieren und nach einem Neustart kontrollieren.
