# 126: Doku je Erweiterung und Ereignis-Werkzeuge über MCP

**What to build:** `docs/ereignisse.md` gliedert den Katalog nach Erweiterung, mit Herkunft und einem Beispiel je Ereignis, alles erzeugt aus den Definitionen. Agenten bekommen über MCP `list_events` mit denselben Daten und `events_since` zum Nachlesen, nur zum Lesen.

**Type:** task

**Blocked by:** 123

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E4), erweiterungen/17 (Werkzeugsatz „extensions“, Q35), `tests/support/event-catalog.ts`, `docs/ereignisse.md`.

## Entscheidungen

- Das Beispiel je Ereignis steht in der Definition (`example`) und wird gegen das Schema geprüft. So veraltet es nicht.
- `events_since` liefert höchstens `JOURNAL_PAGE` Ereignisse mit `more`, wie `events.since`. Es startet nichts und schreibt nichts. Es kommt in den Server „extensions“, den der MCP-Endpunkt der App anbietet (Bereich `mcp-server`), und gilt nur für Sessions, denen der Nutzer ihn gibt (Q35). Ob es auch in den gemeinsamen Zugang der Workflows gehört (workflows/25), entscheidet die Triage. Keine Änderung an der Konfiguration von Claude Code (ADR 0028).

## Abnahmekriterien

- [ ] `docs/ereignisse.md` hat je Erweiterung (Kern zuerst) einen Abschnitt mit Name, Satz, Nutzlast, Beispiel und Herkunft. Der Doku-Test schreibt und prüft ihn.
  - Prüfung: standard · Doku-Test grün; neues Ereignis ohne Neuschreiben lässt ihn scheitern · manual
- [ ] Jedes Ereignis hat ein Beispiel, das sein Schema besteht.
  - Prüfung: standard · Lint-Test über den ganzen Katalog · manual
- [ ] `list_events` liefert je Ereignis Erweiterung, Name, Satz, Schema der Nutzlast als Daten und das Beispiel.
  - Prüfung: standard · Unit-Test des Werkzeugs gegen das Manifest · manual
- [ ] `events_since` liest nach einem Cursor, meldet `expired` als Wort und liest kein Ereignis einer abgeschalteten Erweiterung.
  - Prüfung: review · Unit-Test mit Fixture-Journal · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main).
