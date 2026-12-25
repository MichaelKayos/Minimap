# 42: Ereignisse abonnieren für Aufrufer des Katalogs

**What to build:** Ein Aufrufer des Katalogs abonniert die Ereignisse seines Ordners aus dem Ereigniskatalog als Strom und holt Verpasstes nach.

**Type:** task

**Blocked by:** 38, 39, 44

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 1 · Entscheidungen 31, 107

**Anforderungen:** A5, A22

Der Ereigniskatalog folgt ADR `0027-ereignisse-als-typisierter-strom-mit-journal`; heute gibt es `events.subscribe`, `events.ack` und `events.since` nur im Fenstervertrag. Der Strom steht im Katalog des Kerns (E146). Geteilte Dateien: `src/shared/agent-api/kernel-operations.ts`, `src/main/agent-api/handlers.ts` und die Zeile `AGENT_API_VERSION` in `src/shared/agent-api/define-operation.ts` (nach #351 `1.3`; eine neue Operation erhöht die Nebennummer) mit 34, 39, 44, 45 und workflow-board/67. Reihenfolge der Schreiber an diesen Dateien, als Blocker gesetzt: 34, 39, workflow-board/67, 45, 44, 42. Der Blocker 44 steht nur für diese Reihenfolge; 39 nennt den Strom mit seiner Art.

## Abnahmekriterien

- [ ] Der Strom liefert nur Ereignisse des Ordners des Aufrufers und nur die Arten, die der Ereigniskatalog für Aufrufer von außen freigibt; Stufe `see`.
  - Prüfung: critical · Test mit zwei Ordnern: kein Ereignis des anderen Ordners kommt an · manual
- [ ] Mit einer Folgenummer holt der Aufrufer Verpasstes aus dem Journal nach; liegt sie zu weit zurück, antwortet der Strom mit `missed` und einer neuen Momentaufnahme.
  - Prüfung: standard · Test mit Journal aus `tests/fakes/` · manual
- [ ] Das Abonnement läuft ohne Fenster; der leere Platzhalter für den Client `local` in `src/main/app/headless.ts` entfällt.
  - Prüfung: standard · Test im Zusammenbau ohne Fenster · manual

## Comments
