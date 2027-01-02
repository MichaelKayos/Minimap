# 38: Der Orchestrator startet Agents und Worker

**What to build:** Der Orchestrator einer ausführenden Factory startet die konfigurierten Agents und Worker selbst, sobald es ausführbare Arbeit und einen freien Platz gibt.

**Type:** task

**Blocked by:** 36, 37, sessions/97

**Status:** needs-triage

Plan: [Vom Konto bis zur laufenden Factory](../specs/work-backlog-factory-reise.md)

**Anforderungen:** A2, A3

In der lokalen Betriebsart führt die eigene Factory aus. Im Verbund gehört die Ausführung der zuständigen Subfactory. Die Main-Factory verwaltet keine Worker. Ein freier Platz meldet Bedarf. Erst nach der bestätigten Übernahme darf die Factory einen Workspace zuteilen und den Einsatz starten.

Die Grundlage ist die [Hauptsession](../../sessions/issues/97-hauptsession-orchestriert-weitere-sessions.md), die weitere Sessions führt. Hier kommt nur hinzu, was die Factory vorgibt: Vorlage, Platz und Auswahlregel. Berührt Dateien des Session-Dienstes, vor dem Bau absprechen.

## Abnahmekriterien

- [ ] Er startet nur, was in der aktivierten Konfiguration steht, und nie mehr zugleich als eingestellt.
  - Prüfung: critical · Test mit erreichter Grenze und unbekannter Vorlage
- [ ] Ein gestarteter Einsatz hat höchstens die Rechte seiner Rolle. Der Orchestrator kann keine erweitern.
  - Prüfung: critical · Test je Rolle
- [ ] Nach einem Neustart oder einem Start mit unbekanntem Ausgang läuft kein Auftrag doppelt.
  - Prüfung: critical · Test mit Abbruch vor und nach dem Start
- [ ] Pausiert die Factory, startet nichts Neues. Laufendes erreicht einen sicheren Stand.
  - Prüfung: critical · Test
- [ ] Am Ticket steht, wer den Einsatz warum gestartet hat.
  - Prüfung: standard · Test

## Comments

- 2027-01-01 · Aus dem Auftrag des Nutzers angelegt.
- 2027-01-01 · Nach dem zweiten Auftrag später: Der 1. Release braucht es nicht, siehe [damalige Reihenfolge](https://github.com/Luis85/Minimap-Fork/blob/b407163dfeded2b20c93966fb2a889c228e5f407/.scratch/delivery-system/specs/work-backlog-factory-reise.md#reihenfolge).
- 2027-01-01 · [R8](../specs/work-backlog-factory-reise.md#entscheidungen) · Der lokale Start ist Teil des gemeinsamen Entwurfs. Im Verbund liegt der Start bei der zuständigen Subfactory.
