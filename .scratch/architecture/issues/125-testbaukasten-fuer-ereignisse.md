# 125: Testbaukasten und Rezept für Ereignisse

**What to build:** Ein neues Ereignis bedeutet eine Definition, eine Zeile in `ORIGINS` und einen Test. Dafür gibt es einen Fake-Sink unter `tests/fakes/`, `expectEvent()`/`expectNoEvent()` und ein Rezept, das für Kern, Kern-Erweiterung und Nutzer-Erweiterung gleich ist.

**Type:** task

**Blocked by:** 123

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E4), `docs/howto/anfrage-oder-ereignis.md`, `docs/howto/neue-kern-erweiterung.md`, Skill `testing`.

## Abnahmekriterien

- [ ] `tests/fakes/event-sink.ts` sammelt Ereignisse mit Hülle und prüft die Nutzlast gegen das Schema des Katalogs. Ein Ereignis mit falscher Nutzlast lässt den Test scheitern.
  - Prüfung: standard · Unit-Test des Fakes mit gültiger und ungültiger Nutzlast · manual
- [ ] `expectEvent(sink, name, payload?)` und `expectNoEvent` sind typisiert wie `events.on`. Mindestens drei vorhandene Tests (`ticket-events`, `environment-watch`, `extension-switch-events`) nutzen sie.
  - Prüfung: standard · die drei Tests sind umgestellt und grün · manual
- [ ] Das Rezept „Ereignis des Katalogs“ deckt Kern, Kern-Erweiterung und Nutzer-Erweiterung ab, jeweils mit Definition, Herkunft, Test, Doku und `breaking-changes.md`. `neue-kern-erweiterung.md` fragt nach den Ereignissen der neuen Erweiterung.
  - Prüfung: review · ein Agent legt nach dem Rezept ein Probe-Ereignis an, ohne weitere Datei zu suchen · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main).
