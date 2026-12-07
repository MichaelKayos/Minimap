# 40: Nachprüfen schließt, nicht die Bau-Session

**Früher:** `ai-workflow/40`

**What to build:** Eine Bau-Session hakt die Kriterien ab und stellt das Ticket nach „Nachprüfen“, statt es selbst zu schließen; geschlossen wird von einer Nachprüf-Session oder von dir.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Der Bau-Auftrag (`prompt.ts`, de/en) sagt: Kriterien prüfen und abhaken, dann das Ticket in die Nachprüf-Spalte stellen (`stage`), nicht `resolved` setzen.
- [x] Der Nachprüf-Auftrag schließt das Ticket (`resolved`) nur, wenn Commit und Kriterien stimmen, sonst zurück nach „Bauen“ mit Vermerk.
- [x] `CLAUDE.md` und `docs/agents/issue-tracker.md` („Closing implementation tickets“) beschreiben den Ablauf: Umsetzen endet in Nachprüfen, Schließen nach der Prüfung.
- [x] Ein Ticket in „Nachprüfen“ bietet auf Karte und in den Details „Nachprüfen“ als Start an.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 zurückgestellt.
- Entschieden mit dem Nutzer: Nachprüfen schließt (empfohlen). (7. Dezember 2026)
- Grundlage (7. Dezember 2026): Der Bau-Auftrag von `task` und `bug` endet mit „Kriterien abhaken, `stage: <Nachprüf-Spalte>` setzen, nicht `resolved`“ (Spalte aus `reviewColumn(config)`); ohne Nachprüf-Spalte bleibt der bisherige Auftrag. Der Nachprüf-Auftrag nennt die Bau-Spalte (`sessionTarget`) als Weg zurück. Wayfinding-Tickets schließen sich weiter selbst. `CLAUDE.md`, `docs/agents/issue-tracker.md` („Closing implementation tickets“), `triage-labels.md` und `docs/ai-workflow.md` (Phase 6) beschreiben den Ablauf. Kriterium 4 galt schon (`sessionPhase` → `review`, Karte und Details zeigen `phaseAction`), jetzt mit Test. Tests in `board.test.ts`.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests und E2E in der Stufe `fake` (ganze Stufe: alle Fälle außer den bekannten Linux-Ausfällen), Screenshots angesehen. Nicht unter macOS und Windows geprüft. Die Aufträge sind über Unit-Tests geprüft.
