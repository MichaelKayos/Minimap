# 80: Sichtbares git und Dev-Server als eigene Art im Lebenszyklus?

**What to build:** Klären und gegebenenfalls bauen, ob das sichtbare git und der Dev-Server, die heute über `startProgram` in `src/main/terminal/program-run.ts` ohne Lebenszyklus laufen, eine eigene Art im Lebenszyklus (`src/shared/terminal/terminal-lifecycle.ts`) bekommen und damit den einen Weg über `terminals` gehen (ADR 0026, terminal/76).

**Type:** task

**Status:** needs-triage

Herkunft: Abweichung in terminal/76, vom Nutzer am 2026-12-16 auf ein eigenes Ticket verschoben.

## Abnahmekriterien

- [ ] Entscheidung festgehalten: eigene Art oder bewusst außerhalb, mit Grund.
- [ ] Falls eigene Art: Schreiben, Größe und Schließen über `terminals`, geprüft gegen Besitz und `nextAccess`; Lint `minimap/pty-handle-control` ohne Ausnahme für `program-run.ts`.

## Comments
