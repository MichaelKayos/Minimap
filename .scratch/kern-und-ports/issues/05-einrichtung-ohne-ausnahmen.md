# 05: Einrichtung ohne Ausnahmen als Ablaufsteuerung

**What to build:** Die Schritte von `runSetup` geben ihr Scheitern als Wert zurück statt `StepFailure` und `FileFailure` zu werfen; nur Unerwartetes bleibt eine Ausnahme.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/setup/setup.ts:77-92` definiert `StepFailure` und `FileFailure` als Ausnahmen mit Grund.
- Die Schritte werfen sie: `:272`, `:277`, `:293`, `:294`, `:371`, `:385`, `:402`; `failureOf` (`:306-309`) baut sie.
- `runSetup` (`:315-342`) fängt sie in `:337-341` und gibt für alles andere einen freien Text als `message` zurück (`:341`).
- Folge: Welcher Schritt mit welchem Grund endet, steht nur in den `catch`-Zweigen; das widerspricht „Intern ist `Failure | undefined` erlaubt“ (`docs/architecture.md`, „Fehler und Ergebnisse“), wie es `src/main/rename/index.ts` vormacht.
- `SetupResult` (`src/shared/setup/model.ts:97`) steht in `OLD_FORMS` (`tests/lint/ergebnisformen.test.ts:26`). Dieses Ticket ändert die Form im Vertrag nicht; es macht den Umbau dorthin klein.

## Abnahmekriterien

- [ ] `StepFailure` und `FileFailure` gibt es nicht mehr; jeder Schritt gibt `undefined` oder seinen Grund zurück, und `runSetup` hört beim ersten Grund auf.
  - Prüfung: standard · kein `throw` in `src/main/setup/setup.ts` außer für Unerwartetes · manual
- [ ] Das Ergebnis von `runSetup` ist für jeden Fall gleich wie vorher (`done`, `configured`, `invalid`, `failed` mit Pfad, Grund und `created`).
  - Prüfung: standard · bestehende Tests der Einrichtung grün, je Grund ein Fall · manual
- [ ] Ein unerwarteter Fehler wird protokolliert; ob `message` als freier Text bleibt, ist entschieden und im Kommentar festgehalten.
  - Prüfung: standard · Entscheidung im Ticket · manual

## Comments
