# Abstimmung mit dem Studio-ECS

21. Dezember 2026 · [Persistenz](persistenz.md) · Arbeitsbaum 784c auf 30fb9f4c4. Gegenstelle ist codex/studio-ecs-projektkarte in ecs784c, Stand 9567906cf, mit dem Aufbau in ecs02 bis 29135ad7a und der Folgeprüfung auf 73ee034f9. Die Hinweise unter studio-ecs/specs/abgleich-persistenz.md und prozesse-und-zusammenbau/13 in ecs784c sind lokal. Eine ausdrückliche Bestätigung der anderen Session steht aus.

## Ticketnummern

Die [Vorprüfung](https://github.com/MichaelKayos/Minimap/blob/29135ad7a/.scratch/architecture/research/plugin-app-core/ausgangsstand.md) dokumentiert die frühere Kollision mit dem Ereigniszweig. Die dortigen Nummern 123–138 bleiben unverändert. Nur der lokale Persistenzentwurf wurde neu nummeriert. Für frühere Entwurfsnummern 123–144 gilt jeweils +22. Die aktiven Tickets sind [145–166](persistenz.md#arbeitspakete). Dateinamen und Titel bestimmen die Identität beim Abgleich.

## Zuständigkeiten

- Das ECS-Modell verwendet Umgebung, Typ und stabile ID sowie optional eine fixierte Revision. Die Registrierung von Komponenten und Systemen in 7c62a6bbd bleibt unabhängig von der Profilspeicherung. Unbekannte Nutzdaten müssen bei einer Kopie bytegetreu erhalten bleiben. Sie dürfen nicht durch ein Schema für bekannte Komponenten rekonstruiert werden.
- Freigegebene Definitionen liegen unter `.minimap/studio/ecs/` im Projekt. Die Versionsprüfung erfolgt beim Schreiben über EnvironmentFiles. Bei zwei Befehlen mit gleicher Basis darf genau einer die Fassung ändern. Die zweite Seite erhält einen Konflikt mit dem Vergleichsstand. Ein unterbrochener Schreibvorgang darf den gültigen Stand nicht ersetzen.
- Persönliche Auswahl, nicht geteilte Entwürfe, lokale Rechte und gegebenenfalls dauerhaft gehaltene Laufspuren gehören ins Profil. Für neue fachliche Daten im [Profile](../../../src/main/ports/profile.ts) gezielt einen Port ergänzen. Ein Plugin erhält nur die konkret erlaubten Operationen. Die bestehenden Studiodaten, das ECS-Komponentenregister und das Session-Register haben verschiedene Identitäten und Lebenszyklen.
- Ab 105e82eb1 liefert processLog zusätzlich traces. Auf dem Persistenzzweig erzeugt [prepareProcess](../../../src/main/app/app-entry.ts) das Protokoll. Bei der Integration traces von dort an compose reichen und traces.ports als eigenen dritten Parameter an routeAll geben. AppParts.pluginPorts bleibt unverändert. Nur der Systemmonitor erhält beim Start den Diagnosezugang. Keine zweite Protokollinstanz, kein automatisches Archivieren von Diagnosedaten. Damit ist die frühere Empfehlung für 0774492de überholt.
- Die 17 zusätzlichen festen Profilbestände aus 9567906cf, die Kostenbücher und beide Arten von Erweiterungsdateien sind mit main in PR #300 übernommen und [den Ports zugeordnet](persistenz-inventar.md). Der temporäre Übergangsport entfällt.

## Gegenprobe mit der Revisionsverwaltung

Im Folgestand 73ee034f9 enthält 70ae59485 die Umsetzung von studio-ecs/04. Das Modul src/main/studio/ecs-revisions.ts verwendet readText, update, hash und makeFolder des EnvironmentFiles-Ports. Es vergleicht Revision und Version, prüft die Änderung vor dem Schreiben und liefert bei einer Kollision den aktuellen und den vorgeschlagenen Stand. Auswahl, Undo und Redo bleiben je geöffneter Instanz im Speicher. Es gibt keinen zusätzlichen Zugriff auf die private JSON-Ablage. Neustartübergreifende Auswahl wäre eine eigene fachliche Entscheidung. Die Nachprüfung bis 56ee1dbb2 bestätigt diese Grenze auch nach der Aufteilung der Validierung in encode und apply. Für diese Gegenprobe wurde kein Zweig gewechselt.

## Integrationsreihenfolge

1. Den gemeinsamen Zielstand einschließlich der Vorgänger-PRs bestimmen. Identität 5d0e1f35b und Register 7c62a6bbd haben für sich keine Überschneidung mit den bearbeiteten Persistenzdateien.
2. App-Start, Profilfabrik und Plugin-Fabriken zusammenführen. Anstelle des früheren allgemeinen AppData-Zugangs die benötigten Ports einzeln projizieren. Bestehende Erweiterungs- und Diagnoserechte nicht ausweiten.
3. Zusätzliche Speicher auf dem Zielstand inventarisieren, die betroffenen Routen und Testhilfen anpassen und den Profiltest auf diesem Stand ausführen. Die folgenden Treffer einzeln prüfen. Danach getrennt Revision, Neustart, Diagnoseabbau und Berechtigungen prüfen.

## Ergebnis der lokalen Textprobe

Für die bereits in der Basis verfolgten Dateien unter src, tests und docs wurde der aktuelle Arbeitsstand mit 9567906cf auf Basis 30fb9f4c4 verglichen. git merge-file mit Ausgabe nach stdout meldete in 38 von 106 beidseitig geänderten Dateien mögliche Konflikte. Davon entfallen acht Stellen auf compose.ts und sechs auf ipc/routes/all.ts. Der Vergleich berücksichtigt weder neue Dateien noch semantische Konflikte. Es wurde kein Merge vorgenommen.

```text
docs/architecture.md
src/main/agent-inbox/background.ts
src/main/agent-inbox/exchange.ts
src/main/app/app-parts.ts
src/main/app/autopilot-parts.ts
src/main/app/browser-sources.ts
src/main/app/compose.ts
src/main/app/host-parts.ts
src/main/app/native-lifecycle.ts
src/main/autopilot/watcher.ts
src/main/browser/studio.ts
src/main/environment/index.ts
src/main/environment/open-environment.ts
src/main/git/worktree-watch.ts
src/main/ipc/routes/all.ts
src/main/ipc/routes/inbox-access.ts
src/main/ipc/routes/inbox-view.ts
src/main/ipc/routes/inbox.ts
src/main/ipc/routes/new-session.ts
src/main/ipc/routes/studio-handoffs.ts
src/main/ipc/routes/workflow-runs.ts
src/main/ipc/routes/workflow.ts
src/main/sessions/native-sessions.ts
src/main/sessions/native-store.ts
src/main/studio/sources.ts
src/main/windows/index.ts
src/main/workflows/monitor/index.ts
src/main/workflows/policy/ledger.ts
src/main/workflows/triggers/index.ts
tests/unit/main/app/compose-fakes.ts
tests/unit/main/app/compose.test.ts
tests/unit/main/browser/check-run.test.ts
tests/unit/main/browser/preview-sharing.test.ts
tests/unit/main/ipc/routes/native-harness.ts
tests/unit/main/ipc/routes/review-status.test.ts
tests/unit/main/ipc/routes/studio.test.ts
tests/unit/main/ipc/routes/workflow.test.ts
tests/unit/main/workflows/monitor/coordinator.test.ts
```
