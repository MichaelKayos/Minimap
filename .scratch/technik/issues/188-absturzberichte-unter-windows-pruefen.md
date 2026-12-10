# 188: Absturzberichte unter Windows und macOS in der CI prüfen

**What to build:** Ein E2E-Fall erzeugt unter Windows und macOS einen absichtlichen Absturz, findet den Bericht in der Ablage von Crashpad, und `pruneCrashReports` räumt genau diese Ablage auf.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.8, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 14 im Gespräch nach Welle 5; [technik/183](183-absturzberichte-lokal.md) (Paket 5.3; dort nur unter Linux belegt).

**Heute:** `startCrashReports` (`src/main/adapters/electron/diagnostics.ts:47-52`) startet Crashpad ohne Ziel und räumt danach mit `pruneCrashReports(crashFolder(), 10)` auf. `pruneCrashReports` (`src/main/adapters/electron/diagnostics-prune.ts:21-47`) sucht `<Kennung>.dmp` mit `<Kennung>.meta` in den Unterordnern `pending` und `completed` von `Crashpad` im Nutzerdatenordner. Das ist die Ablage unter Linux; unter Windows und macOS legt Crashpad Berichte vermutlich anders ab (etwa in `reports/`, ohne `.meta`), dann wäre das Aufräumen dort wirkungslos. Ungeprüft. Den Absturz einer Seite löst `tests/e2e/fake/09-diagnose-und-menue.e2e.mjs:117` schon aus (`host.window.crash`, `tests/e2e/support/driver.mjs:415`).

**Was:**
- Ein E2E-Fall (in `09-diagnose-und-menue` oder einer eigenen Datei) löst im E2E-Build einen absichtlichen Absturz aus und liest danach die Ablage unter `Crashpad` im Testprofil: Wo liegt der Bericht, mit welchen Dateien?
- Der Fall läuft in der CI unter Windows und macOS (und lokal unter Linux); das Ergebnis je System steht im Ticket mit dem Link zum Lauf.
- `pruneCrashReports` kennt die gefundenen Ablagen; ein Unit-Test je Ablage (Linux, Windows, macOS) mit nachgebautem Ordner.

## Abnahmekriterien

- [ ] Der E2E-Fall findet nach dem absichtlichen Absturz einen Bericht, grün in der CI unter Windows und macOS (Links im Ticket).
- [ ] `pruneCrashReports` behält je Ablage die 10 neuesten Berichte und löscht den Rest; Unit-Tests für jede gefundene Ablage.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
