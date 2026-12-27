# 127: Ereignisse der vorhandenen Kern-Erweiterungen

**What to build:** `system-monitor`, `inbox`, `canvas` und `worktrees` erklären in ihrer Einheit die Ereignisse, die eine Integration oder ein Workflow braucht, und melden sie je an einer Stelle aus ihrem Haupt-Teil.

**Type:** task

**Blocked by:** 123, 125

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E1), `src/shared/plugins/*/index.ts`, `src/main/ipc/plugins/*/`.

## Entscheidungen

Vorschlag, im Grilling oder bei der Triage zu bestätigen. Jede Liste ist klein (Q34), und die Nutzlast hält die Leitplanken des Plans ein.

- `system-monitor.pressure-changed`: `level` (`normal`, `high`, `critical`), nur beim Wechsel der Stufe, nie je Messung.
- `inbox.message-received`: `message` (Kennung), `from` (`agent`, `human`, `workflow`). `inbox.message-answered`: `message`.
- `canvas.saved`: `environment`, `canvas` (Pfad als Kennung); aus dem Speichern der App, nicht je Bewegung.
- `worktrees.added` und `worktrees.removed`: `environment`, `worktree` (Kennung), `branch`. Aus dem Wächter der Worktree-Liste (`worktree-watch.ts`), also auch für Worktrees, die nicht die App anlegte.

## Abnahmekriterien

- [ ] Jede der vier Kern-Erweiterungen hat `events` mit den bestätigten Ereignissen; jedes steht in `ORIGINS` mit genau einer Stelle.
  - Prüfung: standard · Lint-Test `ereignisse-des-kerns` grün · manual
- [ ] Jedes Ereignis hat einen Test mit dem Fake-Sink (125), der Auslösen und Nicht-Auslösen zeigt (etwa keine Meldung beim Start oder bei gleicher Stufe).
  - Prüfung: standard · Unit-Tests grün · manual
- [ ] Ist die Erweiterung abgeschaltet, kommt keines ihrer Ereignisse, und nach dem Einschalten wieder.
  - Prüfung: review · Unit-Test je Erweiterung über den Schalter · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main).
