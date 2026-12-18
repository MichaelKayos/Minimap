# 06: `startNewSession` nimmt ein Optionsobjekt

**What to build:** Die sieben optionalen Parameter von `startNewSession` (Fenster ausgenommen) in ein benanntes Objekt fassen und alle Aufrufer umstellen.

**Type:** task

**Blocked by:** 05

**Status:** needs-triage

## Befund

- `src/main/sessions/new-session.ts:442–453`: `startNewSession(dependencies, environmentPath, input, owner, progress, viaTerminal, worktree, output, signal, copyNote)`, zehn Parameter nach Stelle, sieben davon optional.
- Aufrufer: `src/main/ipc/routes/new-session.ts:238`, `src/main/ipc/routes/handoff-terminal.ts:52`, `src/main/autopilot/start-ticket.ts:464`, `src/main/app/workflow-interactive.ts:39` und Tests unter `tests/unit/main/sessions/`.
- Warum es stört: Wer `copyNote` braucht, muss alle Stellen davor mit `undefined` füllen; gleich typisierte Rückrufe (`progress`, `output`) lassen sich unbemerkt vertauschen.

## Abnahmekriterien

- [ ] `startNewSession` nimmt Abhängigkeiten, Umgebung, Eingabe, Fenster und ein Objekt mit den übrigen Angaben.
  - Prüfung: standard · Signatur in `new-session.ts` gelesen, kein Aufruf mit `undefined` als Platzhalter · manual
- [ ] Alle Aufrufer und Tests sind umgestellt, Verhalten unverändert.
  - Prüfung: standard · `npm run check` grün · manual

## Comments
