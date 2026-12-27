---
stage: verify
---
# 12: Absturzberichte unter Windows und macOS in der CI prüfen

**Früher:** `technik/188`

**What to build:** Ein E2E-Fall erzeugt unter Windows und macOS einen absichtlichen Absturz, findet den Bericht in der Ablage von Crashpad, und `pruneCrashReports` räumt genau diese Ablage auf.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 6.8, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 14 im Gespräch nach Welle 5; [11](11-absturzberichte-lokal.md) (Paket 5.3; dort nur unter Linux belegt).

**Heute:** `startCrashReports` (`src/main/adapters/electron/diagnostics.ts:47-52`) startet Crashpad ohne Ziel und räumt danach mit `pruneCrashReports(crashFolder(), 10)` auf. `pruneCrashReports` (`src/main/adapters/electron/diagnostics-prune.ts:21-47`) sucht `<Kennung>.dmp` mit `<Kennung>.meta` in den Unterordnern `pending` und `completed` von `Crashpad` im Nutzerdatenordner. Das ist die Ablage unter Linux; unter Windows und macOS legt Crashpad Berichte vermutlich anders ab (etwa in `reports/`, ohne `.meta`), dann wäre das Aufräumen dort wirkungslos. Ungeprüft. Den Absturz einer Seite löst `tests/e2e/fake/09-diagnose-und-menue.e2e.mjs:117` schon aus (`host.window.crash`, `tests/e2e/support/driver.mjs:415`).

**Was:**
- Ein E2E-Fall (in `09-diagnose-und-menue` oder einer eigenen Datei) löst im E2E-Build einen absichtlichen Absturz aus und liest danach die Ablage unter `Crashpad` im Testprofil: Wo liegt der Bericht, mit welchen Dateien?
- Der Fall läuft in der CI unter Windows und macOS (und lokal unter Linux); das Ergebnis je System steht im Ticket mit dem Link zum Lauf.
- `pruneCrashReports` kennt die gefundenen Ablagen; ein Unit-Test je Ablage (Linux, Windows, macOS) mit nachgebautem Ordner.

## Abnahmekriterien

- [x] Der E2E-Fall findet nach dem absichtlichen Absturz einen Bericht, grün in der CI unter Windows und macOS (Links im Ticket).
- [x] `pruneCrashReports` behält je Ablage die 10 neuesten Berichte und löscht den Rest; Unit-Tests für jede gefundene Ablage.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, umgesetzt (Kriterien nicht abgehakt: Das Ergebnis unter Windows und macOS steht aus, es kommt über die CI).
  - E2E-Fall: `tests/e2e/fake/24-absturzberichte.e2e.mjs` lässt den Hauptprozess abstürzen, wartet auf eine `.dmp` unter `<Testprofil>/Crashpad`, gibt Ordner und Endungen mit `console.log` aus (`[absturzberichte] <System>: …`, steht im Lauf der CI) und startet danach die App neu. Der Absturz kommt ohne Produktcode und ohne Schalter: neuer Treiberaufruf `host.process.crashMain()` (`tests/e2e/support/driver.mjs`, `host.d.ts`) führt im Hauptprozess `process.crash()` von Electron aus, auf allen Systemen gleich (kein Signal nötig, also auch unter Windows).
  - Gemessen unter Linux (`MINIMAP_E2E_GREP="Absturz des Hauptprozesses" node tests/e2e/run.mjs --stage=fake`, grün): `Crashpad/pending/<id>.dmp`, `pending/<id>.meta`, dazu `client_id` und `settings.dat` im Ordner von Crashpad.
  - `pruneCrashReports` kennt jetzt `pending`, `completed` und `reports`. Linux: `.dmp` mit `.meta` (gemessen). macOS: `pending`/`completed` ohne `.meta`, Windows: `reports/` mit `.dmp` und einer gemeinsamen Datei `metadata` im Ordner von Crashpad: beides **aus der Doku, Beleg über die CI**. `metadata`, `settings.dat` und `new/` bleiben immer stehen. Unit-Tests je Ablage (Linux, macOS, Windows) mit nachgebautem Ordner in `tests/unit/main/adapters/electron/diagnostics-prune.test.ts` (6 grün).
  - Geprüft: Typen, Lint (keine neue Warnung in den angefassten Dateien), Unit-Tests der Datei, E2E-Fall unter Linux. Nicht geprüft: Windows und macOS (CI; der Fall läuft dort in der Stufe `fake`, die in der CI `npm test` bzw. `npm run screenshots` startet), `npm run check`.
  - Offen für die CI: die tatsächliche Ablage je System aus der Zeile `[absturzberichte]` ins Ticket übernehmen; weicht sie ab (etwa anderer Ordnername unter Windows), `CRASH_REPORT_FOLDERS` anpassen.
- 2026-12-10, Beleg aus der CI (Lauf https://github.com/MichaelKayos/Minimap/actions/runs/48571580169, Stand `68f5d537`): Der Fall `24-absturzberichte` ist unter Windows und macOS grün. Gefundene Ablage:
  - win32: `[absturzberichte] win32: Ordner ["","reports"], Endungen ["metadata",".dmp",".dat"]`; Dateien `metadata`, `reports/<id>.dmp`, `settings.dat`.
  - darwin: `[absturzberichte] darwin: Ordner ["pending",""], Endungen [".dmp",".dat"]`; Dateien `pending/<id>.dmp`, `settings.dat` (ohne `.meta`).
  Die Ableitung in `CRASH_REPORT_FOLDERS` stimmt damit; nichts anzupassen.
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterium 1 belegt durch die CI (Lauf 48571580169 und der grüne Lauf auf `7d9a0ed8`), Kriterium 2 durch die Unit-Tests je Ablage. Alle Kriterien abgehakt, in die Prüfspalte.
