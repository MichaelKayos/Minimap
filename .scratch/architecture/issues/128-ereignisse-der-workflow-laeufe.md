# 128: Ereignisse der Workflow-Läufe

**What to build:** Läufe melden ihre Übergänge als `workflow.*`, aus einer Stelle im Laufjournal, damit Erweiterungen, die CLI und andere Workflows darauf reagieren können, ohne das Journal der Läufe abzufragen.

**Type:** task

**Blocked by:** 123, 125

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E2, Offen 1), workflows/12 (Laufjournal), workflows/16 (Läufe überwachen), `src/shared/workflows/journal.ts`.

## Entscheidungen

Vorschlag, bei der Triage zu bestätigen:

- `workflow.run-started`: `environment`, `workflow`, `run`, `trigger` (`manual`, `event`, `schedule`, `completion`), `source` (Lauf-ID des auslösenden Laufs; kann fehlen).
- `workflow.run-waiting`: `run`, `for` (`human`, `event`, `timer`, `agent`, `limit`; bei `limit` dazu ein Feld `limit` mit der Art der Grenze). Das ist der Status „wartet auf dich“ als Wort, nicht als Meldung (keine Benachrichtigung).
- `workflow.run-resumed`: `run`.
- `workflow.run-ended`: `run`, `outcome` (`completed`, `failed`, `stopped`, `cancelled`, `unknown` für einen ungeklärten Ausgang nach Wiederanlauf); bei einem Stopp an einer Grenze dazu `limit`.
- `workflow.task-ended`: `run`, `task` (Kennung des Knotens), `outcome` (`completed`, `failed`, `skipped`). Nur für Aufgaben, nicht für Gateways oder Flüsse (Q34).
- `workflow.activation-changed`: `environment`, `workflow`, `state` (`active`, `paused`, `off`), etwa wenn Q71 eine Aktivierung aussetzt.
- Simulation und Testläufe (`testNodeId`) melden nichts.
- Einzige Stelle: der Übergang, der den Prüfpunkt ins Laufjournal schreibt. Ereignis und Prüfpunkt kommen in derselben Reihenfolge.

## Abnahmekriterien

- [ ] Die bestätigten Ereignisse stehen im Katalog des Kerns (Bereich `workflow`, mit `coreEvent()`) und in `ORIGINS` mit genau einer Stelle.
  - Prüfung: standard · Lint-Test grün · manual
- [ ] Ein Lauf vom Start über Warten bis zum Ende meldet die Folge in der Reihenfolge seiner Prüfpunkte. Ein Neustart der App meldet keinen Übergang doppelt.
  - Prüfung: review · Unit-Test über die Ablaufsteuerung mit Fake-Sink, auch nach Wiederaufnahme · manual
- [ ] Simulationen und Testläufe melden nichts.
  - Prüfung: standard · Unit-Test · manual
- [ ] Die Doku der Workflows (`docs/workflows.md`) nennt die Ereignisse.
  - Prüfung: standard · Abschnitt vorhanden · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main).

2026-12-19 (Orchestrator): Ergänzt nach agent-harness/03 (Nutzerentscheidung): `outcome: 'unknown'`, `for: 'limit'` mit Feld `limit` (keine eigenen Ereignisse für Grenzen), `source` darf eine Lauf-ID jeder Art sein (Workflow, Autopilot, `agent.run-*` aus native-agent-sessions). Gemeinsame Grundform `run-started`/`run-waiting`/`run-resumed`/`run-ended` mit denselben Feldnamen, die Wortmengen gehören dem Bereich. Hinweis: Der Vertrag nutzt `workflow.*` schon für Kanäle des Boards (`workflow.snapshot`, `workflow.config-changed`); die Namen der Ereignisse dürfen mit keinem Kanal gleich sein (prüfen).

2026-12-19 (Orchestrator): Nutzerwunsch „vorher und nachher“: dazu `workflow.task-started` (`run`, `task`, Art der Aufgabe; direkt bevor die Aufgabe läuft); `task-ended` bekommt `rejected` und `unknown`, `run-ended` `rejected`. Vor Lauf und Aufgabe je eine abwartende Stelle im Kern, an der 136 die Eingreifer einhängt; 128 baut nur die Stelle.

2026-12-19 (Orchestrator): Gebaut in Welle 2 (39a72f9c2, eb94cc0bb, 41486a2a6), gemergt als 52f86a213; die Prüfung folgt am Ende. Gewählte Zuordnungen (noch zu bestätigen): `trigger` für Datei, Ticket, Feature und Git ist `event`; Aufruf, Neustart und Abzweig sind `manual` mit `source`. `run-ended` kann nach `unknown` mit dem geklärten Ausgang noch einmal kommen. Bei einem Absturz während einer Pause kommt `task-ended unknown`, aber kein `run-ended`. `agent` und `rejected` stehen im Katalog, werden heute aber nicht gesendet.
