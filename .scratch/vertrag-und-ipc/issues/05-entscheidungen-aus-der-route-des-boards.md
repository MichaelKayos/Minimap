# 05: Entscheidungen aus der Route des Boards in die Funktion `workflow`

**What to build:** `seedSet`, `keepsConfigPrompts` und `rootProblem` ziehen aus `src/main/ipc/routes/workflow.ts` in die Funktion `src/main/workflow/` und werden über ihre Einstiegsdatei importiert; die Route reicht nur noch weiter.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/ipc/routes/workflow.ts:105-110` (`seedSet`): wählt den eingebauten Satz der Vorlagen in der Sprache der App.
- `src/main/ipc/routes/workflow.ts:118-121` (`keepsConfigPrompts`): entscheidet, ob die Prompts noch aus `.minimap/workflow.json` kommen.
- `src/main/ipc/routes/workflow.ts:137-146` (`rootProblem`): entscheidet, was am Ordner der Tickets nicht geht.
- ADR 0015 und `docs/architecture.md` (Tabelle der Schichten): Routen reichen nur weiter, Entscheidungen liegen in der Funktion oder in `src/shared`. Mit 434 Zeilen ist die Datei die größte Route; Logik in ihr ist nur über das Route-Harness testbar.

## Abnahmekriterien

- [ ] Die drei Funktionen liegen unter `src/main/workflow/` und sind über `src/main/workflow/index.ts` exportiert.
  - Prüfung: standard · Die Route importiert sie nur über die Einstiegsdatei · manual
- [ ] Jede hat einen Unit-Test unter `tests/unit/main/workflow/` mit Ersatzteilen aus `tests/fakes/`, ohne Router.
  - Prüfung: standard · Tests grün · manual
- [ ] Die Route verhält sich gleich.
  - Prüfung: standard · Bestehende Tests unter tests/unit/main/ipc/routes für workflow bleiben grün · manual

## Comments
