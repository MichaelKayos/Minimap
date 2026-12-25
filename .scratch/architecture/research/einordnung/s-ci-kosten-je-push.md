# Was ein Push in der CI kostet

Erhebung vom 25. Dezember 2026 für den gemeinsamen Bau von #369 und #357, von einem lesenden Subagenten aus den Workflows unter `.github/workflows/`, den Skripten und der Doku. Alle Pfade relativ zur Wurzel. Dazu ein lesendes `gh pr checks` auf #369 (Entwurf, Lauf 51753986659). Wo Doku und Workflow sich widersprechen, gilt der Workflow.

## 1. Was startet wann

**Push auf einen Entwurf** (`pull_request: synchronize`)
- Workflow „Prüfungen“ startet immer: `pull_request` mit `opened, synchronize, reopened, ready_for_review`, ohne `paths` und ohne `branches` (`.github/workflows/checks.yml:44-45`).
- Jobs im Entwurf mit Code:
  - „Umfang“ (`checks.yml:84-86`)
  - „Schnellprüfung“: Format, oxlint, `quality:static`, ADR-Nummern, Typprüfung, dazu ESLint nur für geänderte Dateien (`checks.yml:69-77`, `.github/workflows/schnellpruefung.yml:34-46`)
  - „Betroffene Unit-Tests (Linux, i/n)“ in 1 bis 2 Teilen (`checks.yml:176-200`)
  - „Build und PTY (Linux)“ (`checks.yml:238-263`)
  - „E2E (Linux)“ mit `auswahl: affected`: „Testbuild“ und „Electron (i/n)“ in 1 bis 2 Teilen (`checks.yml:292-304`, `.github/workflows/electron-e2e-plattform.yml:68, 108-114, 147-155`)
  - das Tor „Entwurf grün“ (`checks.yml:358-362`)
- Im Entwurf übersprungen:
  - ganzes ESLint (`checks.yml:127`), Unit-Tests 3/3 mit Coverage (`:149`), „Coverage und fallow“ (`:207`)
  - Node 26 (`:271-272`), Probe (`:315`), Plattform macOS und Windows (`:386-387`)
  - weitere E2E-Stufen und Paket (`electron-e2e-plattform.yml:175, 256`)
- „Electron E2E“ wird ausgelöst (`electron-e2e.yml:20-23`), aber kein Job läuft: `stand` verlangt „nicht Entwurf“ und das Label (`electron-e2e.yml:62-65`, `:13-14`). Live steht „Neuer Stand“ auf `skipping`.
- „Code-Dokumentation“ läuft nur bei `docs/**`, `GLOSSARY.md`, `scripts/code-doku/**`, `scripts/lib/doc-comments.mjs` oder der Workflow-Datei. Sie hat keinen Entwurfsfilter und gehört nicht zum Tor (`code-doku.yml:3-5, 10-16`).
- „PR-Bericht“ läuft nur bei `.claude/skills/pr-report/**` oder seiner Workflow-Datei (`pr-report.yml:10-13`).
- „Neustart ohne Runner“ hängt per `workflow_run` an jedem beendeten Lauf; sein Job läuft nur bei `failure` im ersten Versuch (`nachstarten.yml:8-11, 19`).

**Bereiter Pull Request** (jeder Push und `ready_for_review`, das neu auslöst: `checks.yml:32, 45`)
- Schnellprüfung ohne ESLint-Basis (`checks.yml:77`), „ESLint (Linux)“ (`:124-127`), „Unit-Tests (Linux, 1–3/3)“ mit Coverage (`:146-155`), „Coverage und fallow“ (`:204-225`), „Build und PTY“.
- „E2E (Linux)“ mit `alle`: Testbuild, drei Teile, „Weitere Electron-Stufen“, „Paket“ (`checks.yml:303`, `electron-e2e-plattform.yml:114, 172-175, 253-256`).
- Das Tor heißt „CI grün“ (`checks.yml:359`).
- Nur bei passenden Pfaden:
  - Node 26 bei `package.json`, `package-lock.json`, `.nvmrc` (`checks.yml:271-272`, `scripts/lib/ci-umfang.mjs:11`)
  - Probe „Entfernen“ (`checks.yml:312-315`, `scripts/lib/ci-umfang.mjs:55-59`)
  - „Plattform (macos/windows)“ (`checks.yml:383-387`, `scripts/lib/ci-umfang.mjs:37-46`)

**Nur mit Label `alle-systeme`** (bereiter PR, sofort beim Setzen und bei jedem weiteren Push)
- Windows- und macOS-E2E, „Prüfungen“ mit `teil: nacht` (Plattform, Probe, Node 26) und „Rauchtest im Browser (macOS)“ (`electron-e2e.yml:22-23, 106-168`).
- Im Entwurf wirkt das Label nicht (`electron-e2e.yml:63`).

**Nachts, wöchentlich, von Hand**
- Nachtlauf `electron-e2e.yml`, cron `23 20 * * *`, nur bei neuem Stand von `main` (`:24-27, 58-65`): drei Systeme, `teil: nacht`, Rauchtest, Mutationstests (`:199`), E2E-Zeiten (`:236`).
- „Flake-Lauf“ sonntags (`flakes.yml:13-16`), „Entwicklungsmetriken“ montags (`metriken.yml:7-9`).
- „Pakete“ nur von Hand (`pakete.yml:16-17`).
- „Nachtlauf melden“ nur für geplante Läufe auf `main` (`nachtlauf-melden.yml:24-28`).
- Push auf `main`: `checks.yml:42-43`, `code-doku.yml:7-9`.

**Abweichung in der Doku:** `docs/electron-testing.md:187` nennt für `checks.yml` „nachts auf main (00:41 UTC)“. `checks.yml:41-52` hat keinen `schedule`; die Nacht läuft über `electron-e2e.yml:145-156`.

## 2. Concurrency

- `checks.yml:61-63`: Gruppe `checks-<workflow>-<event>-<ref>` je Pull Request, `cancel-in-progress` nur bei `pull_request`.
- Ein zweiter Push bricht den laufenden Lauf des alten Stands ab (`checks.yml:57`, `docs/electron-testing.md:203`).
- Das Tor hat `!cancelled()` (`checks.yml:362`): Der überholte Commit bekommt kein „Entwurf grün“.
- Abgebrochene Läufe zählen bis zum Abbruch (`docs/adr/0023-e2e-in-pull-requests-nur-unter-linux.md:48`).
- `ready_for_review` fällt in dieselbe Gruppe (gleiches Ereignis und Ref, abgeleitet aus `:45, :62`) und bricht einen laufenden Entwurfslauf ebenfalls ab.
- `electron-e2e.yml:53-55` und `code-doku.yml:22-24` haben ebenfalls `cancel-in-progress: true`; der Label-Lauf hat eine eigene Gruppe.
- `electron-e2e-plattform.yml` hat keine eigene Gruppe, es gilt die des Aufrufers (`:5-6`).
- „Neustart ohne Runner“ startet nur neu, wenn der Branch noch auf dem geprüften Commit steht (`nachstarten.yml:39-40`).

## 3. Push auf einen Branch ohne Pull Request

- Nein. `push` gibt es nur in `checks.yml:42-43` und `code-doku.yml:7-8`, beide mit `branches: [main]`. Die übrigen neun Workflows haben kein `push`.
- Begründung im Workflow: `checks.yml:28`.
- Ein Pull Request von `pr-369/<name>` in den Kopf-Branch würde „Prüfungen“ starten, weil `pull_request` dort keinen `branches`-Filter hat (`checks.yml:44-45`). „Electron E2E“ startete er nicht (`electron-e2e.yml:21`).
- Von Hand geht `gh workflow run electron-e2e.yml --ref <zweig>`: Linux ganz, und der Lauf zählt nicht zu den Prüfungen des Pull Requests (`docs/electron-testing.md:217`).
- Ein `workflow_dispatch` von `checks.yml` liefe als Nicht-Entwurf: alles im Umfang (`checks.yml:109-110`), mit Node 26, Probe, macOS und Windows, ohne E2E (`:295`).

## 4. „Entwurf grün“

- Es ist der Job `gruen` in `checks.yml:358-359`. Der Name kommt aus `github.event.pull_request.draft`: „Entwurf grün“ im Entwurf, sonst „CI grün“.
- Er fasst zusammen: `schnellpruefung, umfang, eslint, unit, unit-entwurf, coverage, build, node26, e2e` (`:360`).
- Rot wird er bei `failure` oder `cancelled`; übersprungene Jobs zählen als bestanden (`:355, 368-373`).
- Er gibt nie einen Merge frei (`:352`, `DEFINITION_OF_DONE.md:16`, `AGENTS.md:7`), darf aber Ticket-Kriterien belegen (`docs/agents/issue-tracker.md:343`, ADR 0023 `:54`).
- Ein Neustart eines Entwurfslaufs meldet weiter „Entwurf grün“ (`checks.yml:353-354`).
- Pflichtprüfung im Ruleset ist das Tor noch nicht (`checks.yml:20-21`).
- Mit gh: `gh pr checks <pr>` oder `--watch` (`.claude/skills/prepare-pr-review/SKILL.md:35`, `.claude/skills/continue-pr/SKILL.md:47`). Die Zeile heißt genau `Entwurf grün`; live auf PR 369: `Entwurf grün  pass  3s`.
- Jobs aus aufgerufenen Workflows heißen dort `Schnellprüfung / Format, oxlint, fallow und Typprüfung`, `E2E (Linux) / Testbuild`, `E2E (Linux) / Electron (1/1)`.
- `nachstarten.yml:34` nennt dieselben beiden Tornamen.

## 5. Auswahl im Entwurf

**Grundlage ist der ganze Diff des Pull Requests gegen die Basis, nicht der einzelne Push** (`checks.yml:79, 106-112`; ADR 0023 `:48`).

- **Umfang:** `git diff --name-only BASIS...STAND | ci-umfang.mjs` liefert `code`, `abhaengigkeiten`, `probe`, `plattform`, `unit_teile` (`scripts/quality/ci-umfang.mjs:10-11`).
- **Unit-Tests** (`scripts/quality/unit-entwurf.mjs:19-27`, `scripts/lib/draft-tests.mjs:60-80`):
  - `vitest --changed origin/<Basis>` über die Projekte außer `lint`
  - im ersten Teil dazu die Tests, die geänderte Dateien als Daten lesen, und die vier Regeltests
  - alle Tests bei `package.json`, Lockfile, Vite- oder Vitest-Konfiguration, `tsconfig*`, Setups (`draft-tests.mjs:15-24, 35-36`)
  - zwei Teile bei `src/shared/`, mehr als 100 geänderten Modulen oder allen Tests, sonst einer (`draft-tests.mjs:32, 42-47`)
  - nicht gefunden wird ein Test, der Quelltext unter `src/` als Text liest (`docs/electron-testing.md:210`)
- **E2E** (`electron-e2e-plattform.yml:95`, `scripts/quality/e2e-auswahl.mjs:14-22`):
  - Tabelle `AREAS` (`scripts/lib/e2e-affected.mjs:79`)
  - ganze Fake-Stufe bei `WHOLE_STAGE` (`:192-201`), bei `src/` ohne Bereich und bei jedem unbekannten Pfad (`:240, 286`). Laut `docs/electron-testing.md:57` zählen dazu `src/main/`, `src/shared/`, Stores, Stile, `ui`, Dialoge, Harness.
  - nur der Kern, wenn allein `UNRELATED` oder Markdown geändert ist (`:207-228, 241`; `KERN` in `scripts/lib/e2e-plan.mjs:231`)
  - Teile nach Zeit: etwa 160 s je Teil, höchstens zwei, nie mehr als Dateien (`e2e-affected.mjs:341-343, 361`)
  - `tests/e2e/impact.json` fehlt im Repo, es gilt also nur die Tabelle
- **Wird der Lauf größer, wenn der Branch `main` mergt?** Nicht in der Auswahl: Verglichen wird mit Drei-Punkt-Diff oder Merge-Basis (`checks.yml:112`, `electron-e2e-plattform.yml:95`, `scripts/lib/change-scope.mjs:36-47`). Der Merge ist aber ein Push, also ein neuer Lauf und Abbruch des laufenden.
- **Wird er größer mit vielen Dateien?** Ja, bis zur festen Obergrenze von zwei Unit-Teilen (alle Tests) und der ganzen Fake-Stufe in zwei Teilen. Berührt der Pull Request einmal `src/main/` oder `src/shared/`, fährt jeder weitere Push dieses Maximum (ADR 0023 `:48`).
- **Fast nichts** startet nur ein Pull Request, der insgesamt nur Doku ändert:
  - Als Doku zählen `docs/`, `.scratch/`, `.claude/`, Markdown der Wurzel und `.minimap/pull-requests/*.md`; `.js`, `.ts`, `.vue` oder `.json` darin zählen als Code (`scripts/lib/ci-umfang.mjs:9-17`).
  - Dann laufen nur „Umfang“ (Format und `doku.mjs`, `checks.yml:114-119`) und das Tor (`docs/electron-testing.md:205`), dazu bei `docs/**` die „Code-Dokumentation“.
  - `docs/electron-testing.md:189` sagt „außer der Schnellprüfung“; laut `checks.yml:72-74` ist sie bei reiner Doku übersprungen.
- Ein Ticket- oder Doku-Push auf einen Pull Request, der schon Code enthält, fährt den vollen Entwurfslauf. PR 369 zählt bereits als Code: Schnellprüfung, Build und E2E-Kern liefen in Lauf 51753986659.

## 6. Dauer und Runner

- **Runner-Minuten, gemessen nach testarchitektur/99** (`.scratch/testarchitektur/issues/99-suite-entwurf.md:40, 51, 58`):

  | Fall | Runner-Minuten |
  | --- | --- |
  | nur Doku | 6 |
  | eine Komponente | 12 |
  | teuerster Fall (alle Unit-Tests, ganze E2E-Stufe) | 35 bis 36 |
  | „Code-Dokumentation“ zusätzlich | rund 2 |

- Ziel sind höchstens 40 (`.scratch/testarchitektur/specs/teststufen.md:33, 46`).
- Veraltet, weil vor /99 gemessen oder geschätzt: 89 bis 98 Minuten bei 24 bis 27 Jobs (`teststufen.md:11`, ADR 0023 `:52`) und die Tabelle mit drei E2E-Teilen (ADR 0023 `:41-46`). Heute gilt `CI_PARTS = 2`.
- **Jobs, abgeleitet aus `checks.yml`, nicht als Zahl belegt:**
  - mit Code 7 bis 9 Linux-Jobs: Umfang, Schnellprüfung, 1–2 Unit, Build und PTY, Testbuild, 1–2 Electron, Tor
  - nach der Schnellprüfung 3 bis 4 zugleich
  - nur Doku 2 Jobs
  - alle auf `ubuntu-24.04` oder `ubuntu-latest`, kein macOS, kein Windows (`checks.yml:86, 180, 242`; `schnellpruefung.yml:22`)
- **Wanduhr gesamt: nicht belegt.** Teilwerte:
  - Das erste Tor meldet nach etwa drei Minuten (`scripts/lib/check-push.mjs:67-68`).
  - Der längste E2E-Teil brauchte 440 s samt Einrichtung (`99-suite-entwurf.md:52`).
  - Zeitgrenzen: Schnellprüfung 15, Unit-Entwurf 20, Build 15, E2E-Job 20, E2E-Schritt 12 Minuten (`schnellpruefung.yml:23`; `checks.yml:181, 243, 300`; `electron-e2e-plattform.yml:149`).
- **Ein beobachteter Lauf** (51753986659 auf PR 369, Kern-Fall, kein Doku-Beleg): Umfang 11 s, Schnellprüfung 2m23, Unit 1/1 1m59, Build und PTY 1m31, Testbuild 57 s, Electron 1/1 2m36, Tor 3 s. Der kritische Pfad liegt bei rund 6 Minuten ohne Wartezeit auf Runner.

## 7. Lokal vor dem Push und nur in der CI

| Befehl | Deckt vom Entwurfslauf | Beleg |
| --- | --- | --- |
| `npm run check:push` | Format, oxlint, ESLint für geänderte Dateien (dieselbe Funktion `eslintSteps` wie die CI), die vier Regeltests samt ADR-Nummern | `scripts/lib/check-push.mjs:21-23, 48-61, 70-88`; `scripts/quality/eslint-geaendert.mjs:9, 19`; `draft-tests.mjs:79`; `docs/howto/entwicklungsbefehle.md:6` |
| `npm run check:push -- --voll` | zusätzlich Typprüfung und `quality:static`, also der Rest der Schnellprüfung; Build und Budget nur, wenn die Änderung den Einstieg trifft | `scripts/lib/check-push.mjs:11-18, 78-80, 86`; `schnellpruefung.yml:36, 39` |
| `npm run check:fast -- origin/main` | Typprüfung, oxlint, `vitest --changed` in denselben Projekten wie „Betroffene Unit-Tests“, dazu Tests, die geänderte Doku lesen | `scripts/lib/parallel-steps.mjs:69, 78-95`; `draft-tests.mjs:67` |
| `node tests/e2e/run.mjs --affected` (nach `build:e2e`) | dieselbe Zuordnung wie „E2E (Linux)“ im Entwurf, lokal samt nicht committeter Dateien | `docs/electron-testing.md:57, 213` |
| `npm run quality:change` | nichts vom Entwurfslauf; ist die lokale Ergänzung für Komplexität und CRAP und Regel der DoD | `checks.yml:207, 225`; `docs/agents/issue-tracker.md:343`; `DEFINITION_OF_DONE.md:17`; `AGENTS.md:60` |

- `check:fast` ohne Ref prüft nur nicht committete Änderungen; die CI vergleicht mit der Basis (`scripts/quality/check-fast.mjs:2-4`, `AGENTS.md:54`).
- Auf Rechnern mit höchstens 12 GB entfällt `vue-tsc` lokal (`parallel-steps.mjs:52`).

**Nur die CI im Entwurf**
- `tests/autopilot-cli/linux.mjs`, der Clickdummy-Pilot und `test:pty` gegen echtes node-pty unter Linux (`checks.yml:252-263`).
- Build und Budget, wenn der Einstieg nicht berührt ist oder `--voll` fehlt.
- Tests, die geänderte Nicht-Module (CSS, JSON, Fixtures) beim Namen nennen (`draft-tests.mjs:74-78`; `check-fast.mjs:36` kennt nur Doku-Leser).
- Die E2E unter Linux mit xvfb.

**Nur die CI im bereiten Pull Request** (`docs/agents/issue-tracker.md:343`)
- ganzes ESLint und die übrigen Regeltests
- alle Unit-Tests mit Coverage und Schwellen, `quality:health`
- ganze Fake-Stufe in drei Teilen, die Stufen `real`, `sprache`, `englisch`, das Linux-Paket
- macOS- und Windows-E2E und der Rauchtest nur nachts oder mit Label

## Folgerung für wenige Läufe

Die Auswahl gilt dem ganzen Diff, und ein Umbau in `src/main/` oder `src/shared/` fährt bei jedem Push das Maximum von rund 35 Runner-Minuten; die Kosten hängen also an der Zahl der Pushes, nicht an ihrer Größe, und viele Tickets je Push sind am billigsten. Ein zweiter Push bricht den laufenden Lauf ab und lässt den alten Commit ohne „Entwurf grün“, darum erst nach Ende des Laufs pushen und Ticket-Haken sowie Merges von `main` mit dem nächsten Code-Push bündeln. Teil-Branches ohne Pull Request starten keinen Workflow, die Arbeit der Schreiber lässt sich dort kostenlos sammeln und lokal in den Kopf-Branch mergen. Vor dem Push decken `check:push -- --voll`, `check:fast -- origin/main`, E2E `--affected` und `quality:change` das erste Tor, die betroffenen Unit-Tests, die E2E-Auswahl und die im Entwurf fehlende CRAP-Prüfung ab; nur Linux-Build, PTY, Autopilot-CLI und Clickdummy-Pilot bleiben der CI. Coverage, ganzes ESLint, die weiteren E2E-Stufen und das Paket laufen erst nach `ready_for_review`, sodass am Ende mindestens ein voller Lauf für „CI grün“ nötig ist.
