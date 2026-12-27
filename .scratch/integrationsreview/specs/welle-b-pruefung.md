# Welle B · Prüfstand für PR 34

14. Dezember 2026 · [Umsetzungsplan](stabilisierung-plan.md) · [Ausgangsproben](pruefprotokoll.md) · [Änderungen gegenüber Welle A](https://github.com/MichaelKayos/Minimap/compare/b43da6fbf...4cf646c18)

Basis war der Kopf von PR 34 nach der [Nachprüfung von Welle A](welle-a-nachpruefung.md). IR-01 und IR-03 sind abgenommen. IR-02, IR-04 und IR-05 bleiben in der Prüfung. Die gemeinsame Abnahme von B steht aus. Welle C und M15–M17 bleiben angehalten.

## [IR-06 · Schreibende Arbeit](../issues/06-belegung.md) · 2c6938f70 und 4cf646c18

Der Hauptprozess ordnet schreibende Zugriffe der physischen Arbeitskopie zu. `git/native-folders.ts` reserviert vor der Wirkung und prüft die Identität erneut. Die Reservierung zum Schutz vor Entfernen bleibt separat wirksam. Für eine direkte Agenten-PTY hält der Prozess die Belegung bis zum bestätigten Ende. Bei einem Verbindungsverlust hält der native Schreiber sie bis zur Bestätigung des Adapters.

- Bei bekannten, parallel nutzbaren Schreibern kann der Nutzer einmalig zustimmen. Zurück ist voreingestellt. Ändert sich die Belegung während der Rückfrage, gilt die Zustimmung für einen neuen Schreiber nicht. Jeder Auftrag gibt seinen eigenen Eintrag frei.
- Gleicher Thread, ungeklärtes Ende und Aufräumen haben eigene Sperren. Automatische Schritte übernehmen keine Zustimmung. Schreibende Workflow-Schritte prüfen auch verknüpfte Arbeitskopien. Leser, getrennte Worktrees und normale Entwicklershells bleiben möglich.
- **Nachprüfen** mit `tests/unit/main/git/native-folders.test.ts`, `app/workflow-actors.test.ts`, `ipc/routes/new-session.test.ts`, `ipc/routes/start-direct.test.ts` und `ipc/routes/native-writers.test.ts` unter demselben Teststamm. Wichtig sind gleichzeitige Anfragen, Alias, Ablehnung, geänderte Belegung und die Freigabe nur eines von zwei Aufträgen.

Die Koordination gilt für die von Minimap erfassten Zugriffe. Fremde Editoren können weiterhin schreiben. Bleibt die Bestätigung aus, kann die Kopie belegt bleiben. Der Betriebssystemnachweis für das Ende des Codex-Prozesses bleibt R-01.

## [IR-07 · Ticketvergabe](../issues/07-warteschlange.md) · 7e9a6841a

Die Auswahl und die letzte Prüfung vor dem Start berücksichtigen Terminal und native Sessions gemeinsam. Auch eine freie lebende Session belegt ein verknüpftes Ticket. Bei ungeklärtem Status wartet der Autopilot. Das gilt auch bei freiem Zielordner und erneuter Vergabe von Hand.

Die Prüfung berücksichtigt Verknüpfungen aus Hauptordner und Arbeitskopie, ohne den Ticketinhalt im Worktree zu überschreiben. Nach den asynchronen Abfragen wird der native Zustand unmittelbar vor der Vergabe erneut gelesen. Änderungen stoßen die Prüfung wieder an.

**Nachprüfen** mit `tests/unit/main/app/autopilot-sessions.test.ts` und `tests/unit/main/autopilot/ticket-assignment.test.ts`. Während der Vorbereitung und bei der letzten Abfrage eine Session verknüpfen, ihren Zustand wechseln und sie beenden. Solange die Bindung ungeklärt ist, sind null Starts zulässig, danach höchstens einer. Die allgemeine Wiederholungslogik bleibt IR-10.

## [IR-08 · Arbeit übergeben](../issues/08-terminal.md) · 2c6938f70

[Probe E](pruefprotokoll.md) scheiterte an der Anforderung eines nativen Ziels selbst bei erlaubtem Terminal. Die Quelle bleibt an die native Session gebunden. Das Register prüft das Ziel gemäß seiner eigenen Art und Richtlinie. Bestätigung und Start prüfen die Bindungen erneut. Nur ausgewählte Inhalte gelangen zum Ziel. Ein nativer Entwurf bleibt ungesendet.

Die Übergabe reicht die bereits gehaltene Reservierung an den gestarteten Prozess weiter. Deshalb sind IR-06 und IR-08 zusammen eingecheckt. Bei unklarer Annahme verhindert der gespeicherte Versandstand eine automatische Wiederholung auch nach einem Neustart.

**Nachprüfen** mit `tests/unit/main/app/handoff-terminal.test.ts` (echtes Register, simulierte Außenstellen) und `tests/unit/main/ipc/routes/native-handoff.test.ts`. Vor Bestätigung darf kein Prozess starten. Nach Bestätigung darf genau ein erlaubter Start erfolgen. Widerruf an Quelle oder Ziel, Ordnerwechsel und ungewisser Versand dürfen keinen weiteren Start auslösen.

## [IR-09 · Studio](../issues/09-prototyp.md) · 279df19c6

Eine stabile Auftragskennung verbindet den Startwunsch mit der bestätigten Session-ID. Das klassische Claude-Hintergrundterminal unterstützt den Weg. Native Chats und direkte CLI-Ziele werden vor Start oder Zuordnung mit Grund gesperrt. Die Auswahl wechselt den Anbieter nicht selbsttätig.

Bei gescheiterter Zuordnung lässt sich die Verknüpfung derselben Session erneut versuchen. Eine inzwischen geänderte Zuordnung bleibt geschützt. Die Reparaturmöglichkeit liegt im Speicher der geöffneten Umgebung und geht beim Schließen verloren. Vollständige native Rückmeldungen bleiben Studio 23.

**Nachprüfen** mit `tests/unit/renderer/src/stores/new-session.studio.test.ts`, den Dialogtests unter `tests/unit/renderer/src/components/dialogs/` und `tests/unit/main/studio/handoff-queue.test.ts`. Drei Zielarten, Abbruch, gleichlautende Aufträge und verspätete Reparatur prüfen. Nur die erfolgreiche unterstützte Bestätigung darf einen Prozess starten.

## Gemeinsame Prüfung

- `npm run check` mit sieben Vitest-Workern · 12.644 bestanden, 40 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und Qualität bestanden. Der Build meldet große Chunks. Keine Funktion über der Qualitätsschwelle.
- `npm run quality:change -- --base b43da6fbf` · keine Befunde im Vergleich zu Welle A oder bei den Architekturgrenzen.
- Browser unter Windows mit Chromium und WebKit · 168 von 168 bestanden.
- Electron unter Windows mit `node tests/e2e/run.mjs --stage=fake` · 234 bestanden. Ein Linux-Test zur PTY-Breite wurde übersprungen.

Im ersten Electron-Lauf warteten die Board-Fälle 04b und 04c auf die neue Rückfrage für das belegte Beispielprojekt Nordlicht. Der Lauf wurde abgebrochen. Der Testaufbau bestätigt gezielt diese Rückfrage. 04b prüft Titel, Beschriftungen sowie die sichere Vorgabe für Eingabe und Abbruch. Beide Fälle bestanden im Folgelauf.

Der erste Gesamtlauf scheiterte beim Lesen des inzwischen verschobenen Registertests. Der zweite fand nach bestandenen Tests eine Abdeckungslücke bei `reserveManual`. Drei zusätzliche Routentests prüfen die Ablehnung bei belegtem Ordner sowie die Freigabe bei geänderter Umgebung oder widerrufener Berechtigung. Der Produktcode blieb dabei unverändert.

Die Tests verwenden lokale Ersatzdaten. Live-Anbieter, Paketstarts und weitere Betriebssysteme sind durch diesen lokalen Lauf nicht abgedeckt. Die [unabhängige Freigabeprüfung](stabilisierung-review.md) bleibt ein eigener Auftrag nach Abnahme der drei Wellen.
