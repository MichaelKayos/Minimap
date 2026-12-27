# Karte: Testarchitektur und Leitplanken

Stand: `origin/main` 6b987b634, erfasst am 2026-12-18. Die Teile zu PR #49, „Aufbau“ und die Verweise unter „Schulden und Reibung“ sind auf den gemergten Stand `94b02eb4a` nachgeführt; Kennzahlen und Tickets bleiben beim Stand `6b987b634`.

## Verantwortung

Der Baustein beantwortet eine Frage: Ist diese Änderung in Ordnung? Dazu gehören:

- die Tests aller Schichten (Unit, Komponente, SSR, Konformität der Ports, PTY, Rauchtest im Browser, E2E) samt Fakes, Hilfen und Fixtures;
- die Leitplanken, die die Architektur durchsetzen: fallow (Zonen, toter Code, Zyklen, Duplikate, Komplexität, CRAP), ESLint (Listen erlaubter Module und Aufrufe, eigene Regeln), oxlint (typbasierte Regeln), Typprüfung, Formatierer, Lint-Tests;
- die Prüfschleifen `check:fast`, `check`, `quality:change`, `check:full` und ihre Skripte;
- die CI unter `.github/workflows/` mit Tor „CI grün“, Plattform-Jobs, E2E, Flake-Lauf und Paketbau;
- das Budget des Einstiegs der Oberfläche.

Nicht hier: was ein Test inhaltlich prüft (das gehört zum Baustein des geprüften Codes), die Build-Konfiguration der App (`prozesse-und-zusammenbau`) und der Vertrag selbst (`vertrag-und-ipc`).

## Aufbau

| Modul | Pfad | Aufgabe |
| --- | --- | --- |
| Vitest-Projekte | `vitest.config.ts` | Sieben Projekte (`node`, `node-io`, `lint`, `dom`, `renderer-node`, `ssr`, `clickdummy`), Fristen, Worker-Grenze, Coverage mit Schwellen für `src/shared` und `src/main/ports`. |
| PTY- und Mutationslauf | `vitest.pty.config.ts`, `vitest.mutation.config.ts`, `stryker.config.mjs` | Echtes node-pty (`*.pty.test.ts`) und Mutationstests von Hand. |
| Unit-Tests | `tests/unit/` | Spiegel von `src/` (`main/`, `shared/`, `renderer/`, `preload/`) und `scripts/` (flach unter `tests/unit/scripts/`). |
| Testhilfen der Oberfläche | `tests/unit/*.ts` | `mount.ts`, `fake-api.ts`, `api-module.ts`, `builders.ts`, `fake-window.ts`, `setup-dom.ts`, `setup-renderer-node.ts` und weitere (16 Dateien). |
| Fakes der Ports | `tests/fakes/` | Ersatzteile je Port (`memory-files.ts`, `pty.ts`, `platform.ts` …) und `sid`/`sids` für Session-IDs. |
| Gemeinsame Hilfen | `tests/support/` | `route-harness.ts` (Routen auf dem echten Router), `fake-transport.ts`, `event-catalog.ts` (Katalog der Ereignisse für `docs/ereignisse.md`), `ribbon-probe.ts`, `extension-tools-server.ts`, `skip.ts`. |
| Konformitätssuiten | `tests/files/`, `tests/file-watcher/`, `tests/pty/`, `tests/agent-providers/`, `tests/connection/`, `tests/connection-ipc/`, `tests/event-journal/`, `tests/event-sink/` | Eine Suite je Port, die Adapter und Fake gleichermaßen bestehen. |
| Nachgebautes `claude` | `tests/fake-claude/` | Programm für E2E und Tests, die `claude` starten. |
| Lint-Tests | `tests/lint/` | 40 Testdateien: jede hält eine Regel aus ESLint, fallow oder dem Quelltext fest; `proben.ts`, `ohne-typen.ts` und `quellen.ts` (liest `src/` einmal je Worker) als Hilfen. |
| E2E | `tests/e2e/` | Läufer `run.mjs`/`parallel.mjs`, Stufen (`jobs/` als Journeys nach Jobs, `eigenschaften/`, `real/`, `sprache/`, `messen/`), Treiber `support/driver.mjs` und Geschirr `support/harness.mjs`, E2E-Build unter `build/`, Zeiten `timings.json`. |
| Rauchtest im Browser | `tests/web/` | Oberfläche mit Beispieldaten in Chromium und WebKit (`*.web.mjs`, Playwright). |
| Fixtures | `fixtures/` | Sprachneutrale Daten je Bereich. |
| ESLint | `eslint.config.js`, `eslint-suppressions.json`, `scripts/lib/eslint-e2e.mjs` | Tabellen `allowedModules` und `allowedCalls`, Blöcke je Ort, Plugin `e2e`, Ratsche der Unterdrückungen. |
| oxlint | `.oxlintrc.json` | Schnelle und typbasierte Regeln (vergessene Promises, `switch` ohne alle Fälle). |
| fallow | `.fallowrc.jsonc`, `.fallowrc.main.jsonc` | Zonen und Richtungen; zweiter Lauf für die Ordner des Hauptprozesses; Schwellen für Gesundheit. |
| Prüfskripte | `scripts/quality/` | `check.mjs`, `check-fast.mjs`, `typecheck.mjs`, `quality.mjs`, `entry-budget.mjs`, `ci-umfang.mjs`. |
| Gemeinsame Skriptlogik | `scripts/lib/` | Reine Funktionen hinter den Skripten (`parallel-steps.mjs`, `e2e-plan.mjs`, `e2e-affected.mjs`, `flakes.mjs`, `health-ceiling.mjs` …), meist mit Typen in `.d.mts`. |
| Paketprüfung | `scripts/package/` | `check-*-package.mjs`, `smoke-*-package.mjs`, Prüfsummen, Lizenzen. |
| Messen und Live | `scripts/measure/`, `scripts/dev/live.mjs` | Messungen von Hand; die laufende App über CDP steuern. |
| CI | `.github/workflows/`, `.github/actions/setup/` | `checks.yml` (Tor), `schnellpruefung.yml`, `electron-e2e.yml`, `electron-e2e-plattform.yml`, `flakes.yml`, `nachstarten.yml`, `pakete.yml`. |

```mermaid
flowchart LR
  subgraph Schleifen
    fast[check:fast]
    check[check]
    change[quality:change]
    full[check:full]
  end
  subgraph Werkzeuge
    tsc[Typprüfung vue-tsc/tsc]
    oxl[oxlint]
    esl[ESLint + Plugin e2e]
    fal[fallow zwei Läufe]
    vit[Vitest 7 Projekte]
    pw[Playwright E2E + Web]
  end
  subgraph Testcode
    unit[tests/unit]
    fakes[tests/fakes + tests/support]
    conf[Konformitätssuiten]
    lint[tests/lint]
    e2e[tests/e2e]
  end
  ci[.github/workflows] --> check
  ci --> pw
  fast --> tsc & oxl & vit
  check --> tsc & oxl & esl & vit & fal
  change --> fal
  full --> check & pw
  vit --> unit & lint & conf
  unit --> fakes
  conf --> fakes
  lint -. startet .-> esl
  lint -. liest .-> fal
  fal -. Coverage aus .-> vit
  pw --> e2e
```

## Schnittstellen

Was der Baustein anbietet:

- Befehle in `package.json`: `check:fast`, `check`, `quality`, `quality:static`, `quality:health`, `quality:change`, `check:full`, `test`, `test:watch`, `test:pty`, `test:web`, `test:e2e`, `test:e2e:kern`, `test:e2e:parallel`, `budget`, `live`.
- Für Tests: `mountWithApp` (`tests/unit/mount.ts`), Fake-API mit `answer` (`tests/unit/fake-api.ts`), Route-Harness (`tests/support/route-harness.ts`), Bausteine (`tests/unit/builders.ts`), Fakes je Port (`tests/fakes/`), Konformitätssuiten.
- Für E2E: Treiber `host.*` (`tests/e2e/support/driver.mjs`), Hilfen unter `tests/e2e/support/`.
- Pflichtprüfung „CI grün“ im Ruleset von main (`.github/workflows/checks.yml`, Job `gruen`).

Wovon er abhängt:

- `src/shared/contract/` (Fake-API und Route-Harness prüfen dagegen; `eslint.config.js` liest `reads` für `allowedCalls.componentApi`).
- `src/main/app/host-parts.ts` und der E2E-Einstieg `tests/e2e/build/main.ts` (ersetzt die Plattform).
- `src/main/page/outgoing.ts` (`checkOutgoing` wirft in Vitest, protokolliert im E2E-Build).
- `src/renderer/src/app/api.ts` (das Plugin `fakeApiModule` in `vitest.config.ts` ersetzt es).
- `scripts/clickdummy/` (Projekt `clickdummy`, `test:web` baut einen Clickdummy).

## Datenfluss und Abläufe

`npm run check` (lokal, vor dem Abhaken):

```
scripts/quality/check.mjs
└─ checkPhases (scripts/lib/parallel-steps.mjs) → runPhasesInTerminal
   ├─ Phase 1: npm ls --depth=0 → npm run format:check
   ├─ Phase 2 (Bahnen nebeneinander)
   │  ├─ npm test            → vitest run --coverage (alle Projekte) → coverage/coverage-final.json
   │  └─ npm run typecheck → lint (oxlint, ESLint) → build → budget
   └─ Phase 3: npm run quality → scripts/quality/quality.mjs
      ├─ fallow dead-code, architecture --cycles/--boundaries (beide Konfigurationen), dupes
      └─ fallow health mit FALLOW_COVERAGE → judgeHealth (scripts/lib/health-ceiling.mjs)
```

Pull Request in der CI:

```
checks.yml
├─ schnellpruefung.yml: format:check → oxlint → quality:static → typecheck
├─ umfang: git diff → scripts/quality/ci-umfang.mjs (nur Doku → Rest übersprungen)
├─ eslint: npm run lint:eslint
├─ unit: npm test → build → budget → clickdummy:build → quality:health → test:pty
├─ node26 (nur bei neuen Abhängigkeiten): typecheck → vitest run
├─ e2e (bereit, nicht Entwurf): electron-e2e-plattform.yml (Linux)
├─ gruen: fasst die Linux-Jobs zusammen (Pflichtprüfung)
└─ plattform (macOS, Windows; berät): vitest run → test:pty → build:<paket> → smoke-<paket>-package.mjs
```

Ein E2E-Lauf:

```
npm run test:e2e
├─ build:e2e (tests/e2e/build/electron.vite.config.ts und .real.config.ts)
└─ tests/e2e/run.mjs
   ├─ installFakeClaude (tests/fake-claude/install.mjs), seedFixtures, emptyLoginHome
   ├─ e2eFiles/stageSpecs/timedShard (scripts/lib/e2e-plan.mjs), affectedSpecs (scripts/lib/e2e-affected.mjs)
   └─ Playwright je Stufe (fake, real, sprache, englisch) → Journeys rufen host.* (support/driver.mjs) → harness.mjs → App
```

## Regeln und Leitplanken

Die vollständige Zuordnung Regel → Werkzeug steht in `docs/architecture.md` („Richtung → Werkzeug“, Zeilen 139–182). Die für diesen Baustein eigenen:

| Invariante | Werkzeug | Beleg |
| --- | --- | --- |
| Jede Regel hat genau ein Werkzeug: fallow für Richtungen, ESLint für Modul- und Aufruflisten | Absprache, `architecture/107` | `docs/architecture.md:141` |
| Unit-Tests liegen unter `tests/unit/` und erben die Richtungen ihres Ordners | fallow (Spiegelzonen) | `tests/lint/richtungen.test.ts`, `tests/lint/fixtures-ort.test.ts` |
| Kein vergessenes `.only` | Vitest `allowOnly: false` | `vitest.config.ts:88` |
| Unit-Test höchstens 5 s, Hook 10 s; `node-io` 15/20 s | Vitest | `vitest.config.ts:92-93`, `:120-121` |
| Tests der Oberfläche ersetzen `app/api` nicht mit `vi.mock` | ESLint `allowedCalls.fakeApiMock` | `tests/lint/fake-api-ohne-mock.test.ts` |
| Keine neue `.ssr.test.ts` (Ratsche 31) | Lint-Test | `tests/lint/ssr-tests-fallen-nur.test.ts` |
| Journeys finden über Rolle oder sichtbaren Text | ESLint `e2e/named-selectors` | `tests/lint/e2e-selektoren.test.ts` |
| `test.fixme` nur mit Ticketnummer | ESLint `e2e/fixme-with-ticket` | `tests/lint/e2e-fixme.test.ts` |
| Journeys und Eigenschaften fragen das System nicht ab | ESLint `e2e/no-platform-checks` | `tests/lint/e2e-plattform.test.ts` |
| E2E-Fälle greifen nur über den Treiber in den Hauptprozess | ESLint (`harnessRestriction`, `eslint.config.js:628`) | kein Lint-Test (`docs/architecture.md:173`) |
| Höchstens 400 Codezeilen je Datei unter `src/`, 450 unter `tests/` | ESLint `max-lines` | `eslint.config.js:683-689` |
| Kein toter Code, kein Zyklus, keine Grenzverletzung, kein Duplikat, keine Funktion über Komplexität 20/15 oder CRAP 30 | fallow, blockierend (`MAX_HEALTH_FINDINGS = 0`) | `scripts/quality/quality.mjs:43`, `.fallowrc.jsonc:113-118` |
| Coverage `src/shared` ≥ 85 % Anweisungen, 80 % Zweige; `src/main/ports` ≥ 85 % | Vitest `thresholds` | `vitest.config.ts:231-233` |
| Einstieg der Oberfläche unter dem Budget, ohne `@xyflow/vue` und `shiki` | `npm run budget` | `tests/unit/scripts/entry-budget.test.ts` |
| Unterdrückungen nur in `eslint-suppressions.json`, zählen je Datei | ESLint-Ratsche | `tests/lint/unterdrueckungen.test.ts` |
| Was main schickt, passt zum Vertrag | `checkOutgoing` | wirft in Vitest, lässt die E2E-Stufe scheitern (`docs/architecture.md:241`) |
| Retries bleiben 0; Flakes gehen in die Quarantäne | Absprache, `flakes.yml` | `docs/electron-testing.md` („Flakes und Quarantäne“) |
| Workflows sind geprüft | Unit-Tests | `tests/unit/scripts/ci-workflows.test.ts`, `flakes-workflow.test.ts`, `pakete-workflow.test.ts` |

## Erweiterungspunkte

- Neuen Test schreiben: Skill `testing` wählt die Schicht; Komponenten nach `docs/electron-testing.md`, „Unit- und Komponententests“.
- Neue Journey oder Eigenschaft: [docs/howto/e2e-journey.md](../../../docs/howto/e2e-journey.md), Strategie in [docs/e2e-teststrategie.md](../../../docs/e2e-teststrategie.md).
- Neuer Port mit Fake und Konformitätssuite: [docs/howto/port-mit-adapter.md](../../../docs/howto/port-mit-adapter.md).
- Neue Claude-Version, neue Fixtures: [docs/howto/fixtures-neue-claude-version.md](../../../docs/howto/fixtures-neue-claude-version.md).
- Neue Leitplanke: Zeile in `allowedModules`/`allowedCalls` (`eslint.config.js`) oder Zone in `.fallowrc.jsonc`, dazu ein Lint-Test unter `tests/lint/` mit Proben (`tests/lint/proben.ts`) und eine Zeile in der Tabelle von `docs/architecture.md`.
- Neuer Leistungsvertrag: `*.performance.test.ts` neben dem Test des Moduls (`docs/architecture.md:238`).
- Neuer CI-Schritt: im Workflow und im Test `tests/unit/scripts/ci-workflows.test.ts`.

## Kennzahlen

| Teil | Dateien | Zeilen (`wc -l`) |
| --- | --- | --- |
| `tests/unit` | 1735 | 222 499 |
| `tests/e2e` (Code ohne JSON) | 171 | 20 886 |
| `tests/web` | 52 | 4 608 |
| `tests/lint` | 41 | 3 037 |
| `tests/fakes` | 31 | 2 623 |
| Konformitätssuiten, `tests/fake-claude` und `tests/support` | 17 | 2 248 |
| `scripts/` | 88 | 7 340 |
| `.github/workflows` | 7 | 1 182 |
| `eslint.config.js` / `.fallowrc.jsonc` / `.fallowrc.main.jsonc` / `.oxlintrc.json` / `vitest.config.ts` | 5 | 723 / 315 / 171 / 222 / 225 |

- Unit-Testdateien: `main` 571, `renderer` 870 (davon 347 `*.node.test.ts`, 31 `*.ssr.test.ts`), `shared` 187, `scripts` 36, `preload` 1; 5 Leistungsverträge, 5 PTY-Suiten.
- E2E: 119 Spezifikationen, davon 94 Journeys in 17 Jobs; 39 Rauchtests im Browser.
- Größte Dateien: `tests/e2e/support/harness.mjs` (659 Zeilen, 429 Codezeilen), `tests/e2e/support/driver.mjs` (648, 446 Codezeilen), `tests/unit/renderer/src/stores/terminals.sessions.test.ts` (524, 447 Codezeilen); in `scripts/`: `scripts/dev/live.mjs` (336).
- Abdeckung grob: Von 2008 `.ts`-Dateien unter `src/` haben 1044 keine gleichnamige Testdatei im Spiegel; ohne Sprachkataloge, `index.ts` und Typdateien bleiben rund 760, die meisten unter `src/renderer/src` (285), `src/main/adapters` (66) und `src/main/ports` (45, meist reine Typen). Grobe Zählung nach Dateinamen; ein Test unter anderem Namen zählt nicht. Gemessene Werte liefert nur `npm test` (Coverage).
- `vi.mock`: 218 Aufrufe in 143 Testdateien (Review 2 zählte 132 in 78, `docs/review/foundation-review-2.md:196`).
- `pause(` in E2E: 32 Stellen (Review 2: 39). `eslint-suppressions.json`: 6 Einträge in 5 Dateien.

## Schulden und Reibung

- `docs/architecture.md:145-182`: Die Tabelle „Richtung → Werkzeug“ nennt 18 der 40 Lint-Tests nicht, etwa `tests/lint/provider-grenzen.test.ts`, `tests/lint/v-html-abgesichert.test.ts`, `tests/lint/csp-der-app.test.ts`, `tests/lint/offene-dialoge.test.ts`, `tests/lint/typenpaket.test.ts` (aus PR #49); zehn davon nennt keine Datei unter `docs/`. Die drei übrigen Lint-Tests aus PR #49 stehen in der Tabelle (`:151`, `:164`, `:170`). Folge: Wer eine Regel sucht, findet sie nicht über die Tabelle, und die Regel „jede Regel hat genau ein Werkzeug“ ist nicht nachprüfbar.
- `docs/architecture.md:173`: Die Regel „E2E greift nur über den Treiber“ hat keinen Lint-Test; sie hängt an `harnessRestriction` (`eslint.config.js:628-633`). Folge: Eine Änderung an der Liste der verbotenen Namen fällt keinem Test auf.
- `tests/unit/renderer/src/components/git-bar/GitBar.test.ts:16` und 26 weitere Dateien: `vi.mock('@src/renderer/src/errors/report-error', …)`, obwohl `sendErrorsTo` (`src/renderer/src/errors/report-error.ts:38`) eine Naht ist. Folge: Der häufigste `vi.mock` im Repository ersetzt ein Modul nur, um die Konsole still zu halten.
- `vi.mock` wächst ohne Grenze: 230 Aufrufe in 154 Dateien (6b987b634: 218 in 143) gegenüber 132 in 78 (`docs/review/foundation-review-2.md:196`); nur `app/api` ist gesperrt (`tests/lint/fake-api-ohne-mock.test.ts`). PR #49 bringt ein neues Muster: `vi.mock('@src/shared/plugins', …)` setzt die Probe-Erweiterung (`tests/support/ribbon-probe.ts`) in die Liste, in 6 Dateien. Folge: Tests hängen an inneren Modulpfaden und brechen bei jedem Umzug.
- Die Liste der Vitest-Projekte ohne `lint` steht viermal: `package.json:32` (`test:watch`), `scripts/lib/parallel-steps.mjs:61-72` (`check:fast`), `tests/unit/scripts/parallel-steps.test.ts:81-104` und als Projekte in `vitest.config.ts:96`; der Kopf von `scripts/quality/check-fast.mjs:1` nennt nur noch vier davon. Folge: Ein neues Projekt läuft in `check` mit, in `check:fast` und `test:watch` still nicht.
- `vitest.config.ts:49-66`: Die IO-Suites stehen als Liste von Pfaden; PR #49 und PR #111 haben sie von 10 auf 17 verlängert. Folge: Eine neue Suite mit vielen Dateizugriffen landet im Projekt `node` mit 5 s Frist und schwankt unter Last, bis jemand sie einträgt.
- `.github/workflows/checks.yml:87-88`: „Kein `--cache`: Die Regeln sind typbasiert“; seit infrastructure/24 prüft oxlint die typbasierten Regeln, ESLint braucht Typen nur noch für `minimap/pty-handle-control` in `src/main` (`eslint.config.js:675-681`). Folge: Der längste Linux-Job verzichtet vielleicht ohne Grund auf den Cache.
- `.github/workflows/checks.yml:102-105` setzt `NODE_OPTIONS=--max-old-space-size=4096` für ESLint, `package.json:30` startet ESLint selbst mit 6144. Folge: Die Angabe in der CI wirkt nicht, und der Kommentar beschreibt einen alten Stand.
- `scripts/lib/health-ceiling.mjs:26-33`: Der Zweig „unter dem Deckel“ ist mit `MAX_HEALTH_FINDINGS = 0` (`scripts/quality/quality.mjs:43`) unerreichbar; der Deckel ist seit dem 12. Dezember abgebaut. Folge: Toter Pfad samt Tests in `tests/unit/scripts/health-ceiling.test.ts`.
- `.fallowrc.jsonc:112`: Duplikate werden in `tests/**` nicht gesucht. Folge: Für rund 270 000 Zeilen Testcode gibt es kein Maß für Wiederholung; gemeinsame Bausteine entstehen nur, wenn ein Review sie findet.
- `tests/e2e/support/driver.mjs`: 446 von 450 erlaubten Codezeilen. Folge: Der nächste Befehl des Treibers zwingt zum Teilen mitten in einer anderen Aufgabe.
- Testhilfen liegen an vier Orten: `tests/unit/*.ts` (17 Dateien), `tests/support/`, `tests/fakes/`, Konformitätssuiten in acht Ordnern auf oberster Ebene unter `tests/` (vier davon aus PR #49: `connection/`, `connection-ipc/`, `event-journal/`, `event-sink/`). Folge: Wer eine Hilfe sucht, muss die Aufteilung kennen; `docs/architecture.md:239` zählt sie einzeln auf statt einer Regel.
- `tests/e2e/tsconfig.e2e.json:9` und `tsconfig.scripts.json`: `noImplicitAny: false`. Folge: E2E und Skripte sind schwächer typgeprüft als `src/`.
- `scripts/lib/`: 26 handgeschriebene `.d.mts` neben 34 `.mjs`. Folge: Signaturen stehen doppelt und können auseinanderlaufen.
- `.github/workflows/electron-e2e.yml:45-49` startet die Schnellprüfung bei einem Pull Request mit Label `alle-systeme` ein zweites Mal neben `checks.yml:56`. Folge: doppelte Runner-Minuten; Thema von `infrastructure/23`.

## Was PR #49 gebracht hat (gemergt in 94b02eb4a)

- **PR #49** (`feature/erweiterungen`) ist in `main`. In diesem Baustein: vier neue Lint-Tests `tests/lint/ereignisse-des-kerns.test.ts`, `erweiterungs-host.test.ts`, `typenpaket.test.ts`, `zone-der-erweiterungen.test.ts`; neue Fakes `tests/fakes/connection.ts`, `connection-ipc.ts`, `event-journal.ts`, `event-sink.ts` (`tests/fakes/page.ts` entfällt); vier neue Konformitätssuiten (`tests/connection/`, `tests/connection-ipc/`, `tests/event-journal/`, `tests/event-sink/`); `tests/support/contract-manifest.ts` entfällt zugunsten `tests/support/event-catalog.ts` (sein Kopf nennt noch `./contract-manifest.ts`), dazu `ribbon-probe.ts` und `extension-tools-server.ts`; `.fallowrc.jsonc` mit den Zonen der Erweiterungen unter `boundaries` (`:147`); `scripts/lib/extension-api-types.mjs` erzeugt das Typenpaket. Die Tabelle in `docs/architecture.md` nennt drei der vier neuen Lint-Tests; `typenpaket` fehlt (Ticket 02).
- **PR #111** (native Sessions: Post, Untersessions, Rat) ist ebenfalls gemergt. In diesem Baustein: `tests/lint/quellen.ts` (die Wächter lesen `src/` einmal je Worker), das Projekt `lint` läuft ohne Isolation mit einem Worker (`vitest.config.ts:134-137`), dazu der E2E-Anbieter `tests/e2e/build/mail-provider.ts`.
- Offene Pläne mit Bezug: E2E-Migration auf Journeys (`testing/41` bis `testing/60`, mehrere in `build`), CI schonen (`infrastructure/21` bis `infrastructure/23`), CRAP-Tests (`testarchitektur/26` bis `testarchitektur/38`).

## Offene Fragen

- Soll `vi.mock` interner Module eine Ratsche bekommen wie `.ssr.test.ts`, oder genügt ein Abbau der häufigsten Fälle? (Ticket 04)
- Sollen Duplikate in Tests gemessen werden, und mit welcher Schwelle? `fallow dupes` auf `tests/**` ist heute aus.
- Brauchen die IO-Suites eine Namensregel (`*.io.test.ts`) wie `*.node.test.ts`?
- Wohin gehören Testhilfen: eine Regel statt der Aufzählung in `docs/architecture.md:239`?
- Sind die handgeschriebenen `.d.mts` noch nötig, seit `tsconfig.scripts.json` `checkJs` setzt?
- Viele Tickets aus `testing`, `quality` und `infrastructure` stehen in der Prüfspalte und warten auf Abnahme; ein Abnahme-Durchgang würde die Liste unten stark kürzen.

## Bestehende Tickets zu diesem Baustein

Stand 18. Dezember 2026, nach der Konsolidierung ins Epic „Software Design“ (Zuordnung in [software-design.tsv](../../../docs/agents/scratch-migration/software-design.tsv)). Offen heißt: Status nicht `resolved`, `archived` oder `wontfix`; die Prüfspalte ist `stage: verify`. Der Status hinter jedem Ticket ist der Stand beim Erfassen der Karte.

### Umgezogen

Offene Tickets, die jetzt in diesem Baustein stehen.

#### Leitplanken: ESLint, oxlint, fallow, Lint-Tests

- `testarchitektur/55` — ESLint und geprüfte Grenzen (Arbeitspaket 0.3) — `ready-for-human` — passt, weil es ESLint, fallow oder die Lint-Tests einrichtet oder schärft. (früher `quality/01`)
- `testarchitektur/56` — fallow blockierend schalten — `ready-for-agent` — passt, weil es ESLint, fallow oder die Lint-Tests einrichtet oder schärft. (früher `quality/13`)

#### Prüfschleife und CI

- `testarchitektur/52` — CI bei Push und Pull Request (Arbeitspaket 0.1) — `ready-for-human` — passt, weil es die CI-Workflows unter `.github/workflows` betrifft. (früher `infrastructure/03`)
- `testarchitektur/53` — CI unter Linux — `ready-for-agent` — passt, weil es die CI-Workflows unter `.github/workflows` betrifft. (früher `infrastructure/08`)
- `testarchitektur/54` — `test:pty` und `test:web` laufen in `check:full` und in CI — `ready-for-agent` — passt, weil es `check:full` oder die Paketprüfung in der CI betrifft. (früher `infrastructure/14`)

#### Unit-, Komponenten- und Konformitätstests

- `testarchitektur/15` — PTY-Konformitätssuite — `ready-for-agent` — passt, weil es Fakes, Fixtures oder Konformitätssuiten der Ports betrifft. (früher `testing/13`)
- `testarchitektur/16` — PTY-Port unter Windows abnehmen — `ready-for-human` — passt, weil es Fakes, Fixtures oder Konformitätssuiten der Ports betrifft. (früher `testing/17`)
- `testarchitektur/17` — Windows-Startregeln als JSON-Fixtures — `ready-for-agent` — passt, weil es Fakes, Fixtures oder Konformitätssuiten der Ports betrifft. (früher `testing/19`)
- `testarchitektur/26` — CRAP: Tests für den Workflow-Store — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/69`)
- `testarchitektur/27` — CRAP: Tests für das Workflow-Board im Hauptprozess — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/70`)
- `testarchitektur/28` — CRAP: Komponententests für Board und Ticket-Details — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/71`)
- `testarchitektur/29` — CRAP: Komponententests für Workflow-Dialoge und Vorlagen — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/72`)
- `testarchitektur/30` — CRAP: Tests für Explorer im Hauptprozess und Stores — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/73`)
- `testarchitektur/31` — CRAP: Komponententests für CanvasView — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/74`)
- `testarchitektur/32` — CRAP: Tests für den Terminals-Store (Raster und Lesen) — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/76`)
- `testarchitektur/33` — CRAP: Tests für den Terminals-Store (Menü, Dialoge, Start) — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/77`)
- `testarchitektur/34` — CRAP: Tests für den übrigen Hauptprozess — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/78`)
- `testarchitektur/35` — CRAP: Tests für Migrationsskripte und Test-Helfer — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/79`)
- `testarchitektur/36` — CRAP: Komponententests für Terminal-Kachel und Teiler — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/80`)
- `testarchitektur/37` — CRAP: Komponententests für Umgebung, Wechsel-Panel und Leseansicht — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/81`)
- `testarchitektur/38` — CRAP: Komponententests für Session-Dialog, Einrichtung und Dateisuche — `ready-for-agent` — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht. (früher `testing/82`)
- `testarchitektur/40` — Dateivorschau und Editor als Komponente prüfen — `resolved` (geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/86`)
- `testarchitektur/41` — Explorer und Dateisuche: Hauptprozess und Store mit Vitest prüfen — `resolved` (geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/87`)
- `testarchitektur/42` — Explorer und Dateisuche als Komponenten prüfen — `ready-for-agent` (umgeschrieben am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/88`)
- `testarchitektur/43` — Workflow-Board und Ticket-Details als Komponenten prüfen — `resolved` (geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/90`)
- `testarchitektur/44` — Workflow-Dialoge und Session-Vorlagen als Komponenten prüfen — `ready-for-agent` (umgeschrieben am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/91`)
- `testarchitektur/45` — Sessions und Raster: Store und Hauptprozess mit Vitest prüfen — `needs-triage` — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/92`)
- `testarchitektur/46` — Kacheln, Kopfzeile, Raster und Leseansicht als Komponenten prüfen — `ready-for-agent` (umgeschrieben am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/93`)
- `testarchitektur/47` — Session-Dialoge, Raster-Popup und Teiler als Komponenten prüfen — `resolved` (geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/94`)
- `testarchitektur/48` — Fenster und App-Rahmen im Hauptprozess mit Vitest prüfen — `resolved` (geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/95`)
- `testarchitektur/49` — Terminal-Logik aus TerminalPane.vue herausziehen und prüfen — `resolved` (geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert. (früher `testing/98`)

#### E2E-Suite

- `testarchitektur/08` — Zweite E2E-Stufe: echte Plattform, nachgebautes `claude` (Arbeitspaket 2.5) — `ready-for-human` — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft. (früher `testing/02`)
- `testarchitektur/09` — Windows-Abnahme in einer Sitzung — `ready-for-human` — passt, weil es die E2E auf einem System grün macht oder abnimmt. (früher `testing/04`)
- `testarchitektur/10` — macOS-Abnahme in einer Sitzung — `ready-for-human` — passt, weil es die E2E auf einem System grün macht oder abnimmt. (früher `testing/05`)
- `testarchitektur/11` — E2E unter Linux grün — `ready-for-agent` — passt, weil es die E2E auf einem System grün macht oder abnimmt. (früher `testing/06`)
- `testarchitektur/12` — Linux-Abnahme in einer Sitzung — `ready-for-human` — passt, weil es die E2E auf einem System grün macht oder abnimmt. (früher `testing/07`)
- `testarchitektur/39` — E2E-Fälle streichen, die Unit-Tests schon ganz prüfen — `resolved` (geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es den Umfang der E2E-Suite verkleinert. (früher `testing/84`)
- `testarchitektur/50` — E2E-Suite auf den Smoke-Satz verschlanken — `wontfix` (geschlossen am 18. Dezember 2026, testarchitektur/74: ADR 0022 gilt) — passt, weil es den Umfang der E2E-Suite verkleinert. (früher `testing/99`)
- `testarchitektur/51` — E2E: Umgebungsfenster zwischen Fällen behalten und neu laden — `needs-triage` — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft. (früher `testing/101`)

#### Schwankende und rote Tests

- `testarchitektur/13` — Test „startet im Hintergrund, listet, stoppt und entfernt“ scheitert unter Windows — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/08`)
- `testarchitektur/14` — `npm run screenshots` kopiert keine Bilder, wenn ein fremder Fall scheitert — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/09`)
- `testarchitektur/18` — E2E: sporadische Verlangsamung in der Fake-Stufe ab Fall 5 — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/20`)
- `testarchitektur/19` — Test „nimmt eine gemeldete Datei auf, nur wenn sie sich geändert hat“ scheitert unter Last — `needs-info` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/21`)
- `testarchitektur/20` — Timeouts in `npm run check` unter Last — `ready-for-agent` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/33`)
- `testarchitektur/21` — Unter Windows fehlt nach dem Vollbild-Terminal die Überschrift „Sessions“ — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/63`)
- `testarchitektur/22` — Bildaufnahme der Design-Studio-Ansicht unter Linux (xvfb) — `needs-triage` (Spalte `backlog`) — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/65`)
- `testarchitektur/23` — Rauchtest im Browser unter Linux — `needs-triage` (Spalte `backlog`) — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/66`)
- `testarchitektur/24` — Journey „Tickets ohne Klick starten“: Fall 11 sieht den Autopilot aus und kein Git — `needs-triage` (Spalte `backlog`) — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/67`)
- `testarchitektur/25` — Raster mit zwanzig Kacheln wackelt unter macOS-CI — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `testing/68`)
- `testarchitektur/57` — Unit-Test „meldet höchstens 50 Dateien“ schwankt unter Last — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `dateien/21`)
- `testarchitektur/58` — E2E „hält die Schreibmarke … und die Nummern auf Höhe der Zeilen“ schwankt auf macOS — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `dateien/22`)
- `testarchitektur/59` — Unit-Test „endet beim richtigen Stand …“ schwankt unter Last — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `git/03`)
- `testarchitektur/60` — E2E „graut die offene Session aus und lässt sie nicht ziehen“ schwankt auf macOS — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `sessions/39`)
- `testarchitektur/61` — E2E „teilt Datei + Session …“ schwankt auf macOS — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `sessions/41`)
- `testarchitektur/62` — E2E „zeigt das Terminal erst, wenn sein Bild steht“ findet die Start-Schritte nicht — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `terminal/22`)
- `testarchitektur/63` — Parallele Änderung im Test ohne Rennen — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `workflow-board/22`)
- `testarchitektur/64` — E2E „legt Feature und Ticket an …“ läuft bei schmalem Fenster in den Timeout — `needs-triage` — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst. (früher `workflow-board/45`)
- `testarchitektur/65` — E2E bei jedem Push, lokale Schleife ohne schwere Läufe — `ready-for-agent` — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/104`)
- `testarchitektur/66` — Roter Nachtlauf legt ein Ticket an — `ready-for-agent` (Prüfspalte) — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/105`)
- `testarchitektur/67` — Rauchtest im Browser scheitert unter Linux dauerhaft — `ready-for-agent` — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/106`)
- `testarchitektur/68` — „Knopf Schließen“ scheitert nachts unter macOS — `ready-for-agent` — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/107`)
- `testarchitektur/69` — Mindestzahl der E2E durch die Fallliste ersetzen — `ready-for-agent` (Prüfspalte) — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/108`)
- `testarchitektur/70` — Laufzeiten der E2E automatisch nachziehen — `ready-for-agent` — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/109`)
- `testarchitektur/71` — Zuordnung für `--affected` aus Daten erzeugen — `ready-for-agent` — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/110`)
- `testarchitektur/72` — Unit-Tests in der CI auf Teile verteilen — `ready-for-agent` (Prüfspalte) — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/111`)
- `testarchitektur/73` — Traces und Fehler eines CI-Laufs für Agenten lesbar — `ready-for-agent` (Prüfspalte) — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/112`)
- `testarchitektur/74` — Alte E2E-Tickets gegen ADR 0022 prüfen — `ready-for-agent` (Prüfspalte) — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/113`)
- `testarchitektur/75` — Unerwartete Fehler des Hauptprozesses lassen die Journey scheitern — `ready-for-agent` (Prüfspalte) — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/114`)
- `testarchitektur/76` — Property-based Tests für Leser fremder Daten — `ready-for-agent` (Prüfspalte) — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/115`)
- `testarchitektur/77` — Lärm in den E2E-Protokollen außerhalb der Fehlerregel — `needs-triage` — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/116`)
- `testarchitektur/78` — WebKit verliert unter Linux den Fokus nach Esc in der großen Tabelle — `needs-triage` — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/117`)
- `testarchitektur/79` — Kosten der E2E im Entwurf an drei Pull Requests messen — `ready-for-agent` — aus dem Review der Testsuite vom 18. Dezember 2026 (PR #108). (früher `testing/118`)

### In der Prüfspalte (bleibt)

Umgesetzt, warten auf die Abnahme; sie bleiben in ihrem Bereich, bis sie geschlossen sind.

#### Leitplanken: ESLint, oxlint, fallow, Lint-Tests

- `architecture/18` — Lint: keine Host-APIs in der Oberfläche — `ready-for-agent` (Spalte `verify`) — passt, weil es eine Regel der Leitplanken (ESLint, Lint-Test) einführt oder prüft.
- `architecture/31` — Lint-Ratsche: `electron` nur in `app/` und `adapters/electron/` — `ready-for-agent` (Spalte `verify`) — passt, weil es eine Regel der Leitplanken (ESLint, Lint-Test) einführt oder prüft.
- `architecture/107` — Ein Besitzer je Grenze: fallow für Richtungen, ESLint für Modul-Listen — `ready-for-agent` (Spalte `verify`) — passt, weil es festlegt, welches Werkzeug welche Grenze besitzt (fallow gegen ESLint).
- `quality/14` — fallow-Konfiguration nach der Sichtung — `ready-for-agent` (Spalte `verify`) — passt, weil es ESLint, fallow oder die Lint-Tests einrichtet oder schärft.
- `quality/33` — Lint-Tests entschlacken: Deckel als Zahl, keine festen Pfade, Budget am gebauten Paket — `ready-for-agent` (Spalte `verify`) — passt, weil es ESLint, fallow oder die Lint-Tests einrichtet oder schärft.
- `quality/36` — `eslint.config.js` aus einer Tabelle, unter 450 Zeilen — `ready-for-agent` (Spalte `verify`) — passt, weil es ESLint, fallow oder die Lint-Tests einrichtet oder schärft.
- `quality/37` — Zeilen je Datei mit ESLint begrenzen — `ready-for-agent` (Spalte `verify`) — passt, weil es ESLint, fallow oder die Lint-Tests einrichtet oder schärft.
- `quality/38` — Ratsche für `max-lines` — `ready-for-agent` (Spalte `verify`) — passt, weil es ESLint, fallow oder die Lint-Tests einrichtet oder schärft.
- `quality/15` — Ungenutzte Exporte, Typ-Exporte und Store-Mitglieder entfernen — `ready-for-agent` (Spalte `verify`) — passt, weil es einen fallow-Befund abbaut, den die blockierende Prüfung sonst meldet.
- `quality/16` — Doppelte Exporte: zusammenführen und eindeutig benennen — `ready-for-agent` (Spalte `verify`) — passt, weil es einen fallow-Befund abbaut, den die blockierende Prüfung sonst meldet.
- `quality/17` — Duplikate in Vue-Komponenten auflösen — `ready-for-agent` (Spalte `verify`) — passt, weil es einen fallow-Befund abbaut, den die blockierende Prüfung sonst meldet.
- `quality/18` — Duplikate im übrigen Code auflösen — `ready-for-agent` (Spalte `verify`) — passt, weil es einen fallow-Befund abbaut, den die blockierende Prüfung sonst meldet.
- `quality/20` — Komplexität im Workflow-Board senken — `ready-for-agent` (Spalte `verify`) — passt, weil es einen fallow-Befund abbaut, den die blockierende Prüfung sonst meldet.
- `quality/22` — Komplexität im übrigen Code senken — `ready-for-agent` (Spalte `verify`) — passt, weil es einen fallow-Befund abbaut, den die blockierende Prüfung sonst meldet.
- `quality/40` — Kleinere Befunde nach Welle 5 — `ready-for-agent` (Spalte `verify`) — passt, weil es einen fallow-Befund abbaut, den die blockierende Prüfung sonst meldet.
- `quality/19` — Echte Coverage für fallow — `ready-for-agent` (Spalte `verify`) — passt, weil es die Coverage und die CRAP- und Komplexitätsprüfung von fallow betrifft.
- `quality/23` — CRAP-Befunde mit echter Coverage sichten — `ready-for-agent` (Spalte `verify`) — passt, weil es die Coverage und die CRAP- und Komplexitätsprüfung von fallow betrifft.
- `quality/25` — Entscheidung: Komplexität und CRAP schon jetzt gegen eine Baseline blockieren? — `ready-for-agent` (Spalte `verify`) — passt, weil es die Coverage und die CRAP- und Komplexitätsprüfung von fallow betrifft.
- `quality/39` — Deckel ohne Coverage scheitert in der CI — `ready-for-agent` (Spalte `verify`) — passt, weil es die Coverage und die CRAP- und Komplexitätsprüfung von fallow betrifft.
- `quality/32` — Ein Formatierer für das ganze Repo — `ready-for-agent` (Spalte `verify`) — passt, weil es Formatierer, Typprüfung oder Aliase der Tests betrifft.
- `quality/34` — Typprüfung über `src` hinaus; gemeinsame tsconfig-Basis — `ready-for-agent` (Spalte `verify`) — passt, weil es Formatierer, Typprüfung oder Aliase der Tests betrifft.
- `quality/35` — Ein Alias für `src` in Tests — `ready-for-agent` (Spalte `verify`) — passt, weil es Formatierer, Typprüfung oder Aliase der Tests betrifft.
- `quality/11` — Regel: KI-Sessions führen `npm run check` vor dem Abhaken aus — `ready-for-agent` (Spalte `verify`) — passt, weil es die Regel „check vor dem Abhaken“ betrifft.

#### Prüfschleife und CI

- `infrastructure/19` — Keine doppelten Unit-Jobs, CI bricht früh ab — `ready-for-agent` (Spalte `verify`) — passt, weil es die CI-Workflows unter `.github/workflows` betrifft.
- `infrastructure/15` — `check:fast` nimmt einen Ref — `ready-for-agent` (Spalte `verify`) — passt, weil es die lokale Prüfschleife (`check`, `check:fast`, Vitest-Worker) betrifft.
- `infrastructure/16` — Lokale Prüfungen mit begrenzter Zahl an Vitest-Workern — `ready-for-agent` (Spalte `verify`) — passt, weil es die lokale Prüfschleife (`check`, `check:fast`, Vitest-Worker) betrifft.
- `infrastructure/25` — `npm test` passt auf den Entwicklungsrechner — `ready-for-agent` (Spalte `verify`) — passt, weil es die lokale Prüfschleife (`check`, `check:fast`, Vitest-Worker) betrifft.
- `infrastructure/26` — Schnelle Schleife: `check:fast`, `test:watch`, Lint-Tests als eigenes Projekt — `ready-for-agent` (Spalte `verify`) — passt, weil es die lokale Prüfschleife (`check`, `check:fast`, Vitest-Worker) betrifft.
- `infrastructure/10` — `check:full` prüft das Linux-Paket — `ready-for-agent` (Spalte `verify`) — passt, weil es `check:full` oder die Paketprüfung in der CI betrifft.
- `infrastructure/11` — `check:full` prüft das macOS-Paket — `ready-for-agent` (Spalte `verify`) — passt, weil es `check:full` oder die Paketprüfung in der CI betrifft.
- `infrastructure/17` — Windows-Pakettest auf seine eigene Instanz begrenzen — `ready-for-agent` (Spalte `verify`) — passt, weil es `check:full` oder die Paketprüfung in der CI betrifft.
- `release-workflow/02` — Test-Build für drei Plattformen — `ready-for-agent` (Spalte `verify`) — passt, weil es `check:full` oder die Paketprüfung in der CI betrifft.
- `terminal/58` — Addon des Job-Objekts im CI bauen statt als Datei im Repository — `ready-for-agent` (Spalte `verify`) — passt, weil es `check:full` oder die Paketprüfung in der CI betrifft.
- `security/08` — Regel für Electron-Upgrades; Fuses auch im macOS-Paket prüfen — `ready-for-agent` (Spalte `verify`) — passt, weil es `check:full` oder die Paketprüfung in der CI betrifft.

#### Unit-, Komponenten- und Konformitätstests

- `testing/11` — Echte SDK-Auflistung gegen ein Fixture-Home — `ready-for-agent` (Spalte `verify`) — passt, weil es Fakes, Fixtures oder Konformitätssuiten der Ports betrifft.
- `testing/12` — Startregeln und DA1 als JSON-Fixtures — `ready-for-agent` (Spalte `verify`) — passt, weil es Fakes, Fixtures oder Konformitätssuiten der Ports betrifft.
- `testing/14` — `fake-api` in einen vi-freien Kern und eine Vitest-Hülle teilen — `ready-for-agent` (Spalte `verify`) — passt, weil es Fakes, Fixtures oder Konformitätssuiten der Ports betrifft.
- `testing/83` — Testinfrastruktur für Komponententests und Fakes — `needs-triage` (Spalte `verify`) — passt, weil es Fakes, Fixtures oder Konformitätssuiten der Ports betrifft.
- `testing/18` — Unit-Tests unter `tests/unit/` — `ready-for-agent` (Spalte `verify`) — passt, weil es Ort, Stil oder Fristen der Unit-Tests betrifft.
- `testing/29` — Der Vertrag wird in Tests und E2E wirklich geprüft — `ready-for-agent` (Spalte `verify`) — passt, weil es Ort, Stil oder Fristen der Unit-Tests betrifft.
- `testing/61` — Vitest-Timeouts ausdrücklich, IO-Timeouts unter Windows — `ready-for-agent` (Spalte `verify`) — passt, weil es Ort, Stil oder Fristen der Unit-Tests betrifft.
- `testing/64` — Plattformfälle aus den Journeys in Unit-, Komponenten- und PTY-Tests — `ready-for-agent` (Spalte `verify`) — passt, weil es Ort, Stil oder Fristen der Unit-Tests betrifft.
- `testing/102` — Tests der Oberfläche: ein Stil, gemeinsame Bausteine — `ready-for-agent` (Spalte `verify`) — passt, weil es Ort, Stil oder Fristen der Unit-Tests betrifft.
- `testing/103` — Mutationstests mit Stryker, von Hand — `ready-for-agent` (Spalte `verify`) — passt, weil es Ort, Stil oder Fristen der Unit-Tests betrifft.
- `testing/75` — CRAP: Komponententests für Datei-Explorer und Vorschau — `ready-for-agent` (Spalte `verify`) — passt, weil es Tests für eine CRAP-Schwelle von fallow nachzieht.
- `testing/85` — Editor-Wächter und automatisches Speichern mit Vitest prüfen — `resolved` (Spalte `verify`; geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert.
- `testing/89` — Workflow-Board im Hauptprozess mit Vitest prüfen — `resolved` (Spalte `verify`; geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert.
- `testing/96` — Startseite und Sprache als Komponenten prüfen — `resolved` (Spalte `verify`; geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert.
- `testing/97` — Projekt einrichten ohne E2E prüfen — `resolved` (Spalte `verify`; geschlossen am 18. Dezember 2026, testarchitektur/74) — passt, weil es Prüfungen aus der E2E in Unit- oder Komponententests verlagert.

#### E2E-Suite

- `testing/10` — E2E-Stufe „real“ findet das echte `claude` statt des nachgebauten — `ready-for-agent` (Spalte `verify`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft.
- `testing/15` — E2E-Treiberschicht — `ready-for-agent` (Spalte `verify`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft.
- `testing/16` — `dev:web`: die Oberfläche im Browser, als Rauchtest in Chromium und WebKit — `ready-for-agent` (Spalte `verify`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft.
- `testing/28` — E2E nimmt dem Entwickler nicht den Fokus — `ready-for-agent` (Spalte `verify`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft.
- `testing/31` — E2E-Fenster fest auf das CI-Maß 1024 × 684 — `ready-for-agent` (Spalte `verify`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft.
- `testing/36` — E2E-Suite messen und Rückmeldung beschleunigen — `ready-for-agent` (Spalte `verify`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft.
- `testing/38` — Neustarts in der E2E bündeln — `ready-for-agent` (Spalte `verify`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft.
- `testing/39` — E2E-Teile nach Zeit und betroffene Dateien aus dem Diff — `ready-for-agent` (Spalte `verify`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft.
- `testing/42` — E2E Job 05 „Agenten Kontext geben“ als Journeys (Pilot) — `ready-for-agent` (Spalte `verify`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt.
- `testing/43` — E2E Job 01 „Projekt aufnehmen“ als Journeys — `ready-for-agent` (Spalte `verify`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt.
- `testing/50` — E2E Job 09 „Agenten koordinieren“ als Journeys — `ready-for-agent` (Spalte `verify`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt.
- `testing/51` — E2E Job 10 „Etwas finden“ als Journeys — `ready-for-agent` (Spalte `verify`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt.
- `testing/37` — Reine Oberflächenfälle aus der E2E in Komponententests — `ready-for-agent` (Spalte `verify`) — passt, weil es den Umfang der E2E-Suite verkleinert.
- `testing/27` — Windows-E2E wieder grün — `ready-for-agent` (Spalte `verify`) — passt, weil es die E2E auf einem System grün macht oder abnimmt.
- `reliability/12` — Absturzberichte unter Windows und macOS in der CI prüfen — `ready-for-agent` (Spalte `verify`) — passt, weil es einen neuen E2E-Fall oder Leistungsvertrag in der E2E verlangt.

#### Schwankende und rote Tests

- `testing/32` — Attach vor dem ersten Bild reproduzierbar prüfen — `ready-for-agent` (Spalte `verify`) — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst.
- `testing/34` — Neustart im Inbox-Test vom vorherigen Fenster lösen — `ready-for-agent` (Spalte `verify`) — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst.
- `testing/35` — Im Tastaturtest auf den geladenen Workspace-Umschalter warten — `ready-for-agent` (Spalte `verify`) — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst.
- `testing/40` — „Suche im Fokus beim Anhängen“ scheitert unter Last — `ready-for-agent` (Spalte `verify`) — passt, weil es ein schwankender oder roter Test ist; Ursache liegt oft im Testgerüst.

### Bleibt im Fachbereich

Produktfunktionen bleiben in ihrem Fachbereich. Technische Tickets bleiben, wenn sie zu einem Plan oder PR #49 gehören, gerade gebaut werden oder nicht eindeutig zu einem Baustein gehören; der Grund steht dahinter.

#### Leitplanken: ESLint, oxlint, fallow, Lint-Tests

- `app-rahmen/14` — Wächter gegen festen Text, e2e auf Englisch, Abnahme — `ready-for-human` — passt, weil es eine Regel der Leitplanken (ESLint, Lint-Test) einführt oder prüft. Bleibt: Abnahme des i18n-Plans.
- `quality/21` — Komplexität in Explorer und Canvas senken — `ready-for-agent` — passt, weil es einen fallow-Befund abbaut, den die blockierende Prüfung sonst meldet. Bleibt: mehrere Karten nennen es.

#### Prüfschleife und CI

- `infrastructure/12` — CI: auch die E2E-Stufen `real`, `sprache` und `englisch` — `ready-for-agent` (Spalte `build`) — passt, weil es die CI-Workflows unter `.github/workflows` betrifft. Bleibt: steht in der Spalte „Bauen“.
- `infrastructure/18` — Schnellprüfung als erstes Tor der CI — `ready-for-agent` (Spalte `build`) — passt, weil es die CI-Workflows unter `.github/workflows` betrifft. Bleibt: steht in der Spalte „Bauen“.
- `infrastructure/21` — CI-Setup sparen und Shards nach Laufzeit teilen — `ready-for-agent` (Spalte `build`) — passt, weil es die CI-Workflows unter `.github/workflows` betrifft. Bleibt: steht in der Spalte „Bauen“.
- `infrastructure/22` — E2E in Pull Requests nur unter Linux, je System ein Plattform-Job — `ready-for-agent` (Spalte `build`) — passt, weil es die CI-Workflows unter `.github/workflows` betrifft. Bleibt: steht in der Spalte „Bauen“.
- `infrastructure/23` — CI schont Runner und Wartezeit — `ready-for-agent` (Spalte `build`) — passt, weil es die CI-Workflows unter `.github/workflows` betrifft. Bleibt: steht in der Spalte „Bauen“.

#### E2E-Suite

- `testing/41` — Gerüst der E2E-Suite für Journeys nach Jobs — `ready-for-agent` (Spalte `build`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft. Bleibt: steht in der Spalte „Bauen“.
- `testing/54` — E2E-Prüfungen ohne Auslöser nach tests/e2e/eigenschaften/ — `ready-for-agent` (Spalte `build`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft. Bleibt: steht in der Spalte „Bauen“.
- `testing/55` — Abschluss der Migration der E2E-Suite — `ready-for-agent` (Spalte `build`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft. Bleibt: steht in der Spalte „Bauen“.
- `testing/58` — E2E nach dem Merge von main nachziehen — `ready-for-agent` (Spalte `build`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft. Bleibt: steht in der Spalte „Bauen“.
- `testing/62` — Nächtlicher Flake-Lauf und Quarantäne — `ready-for-agent` (Spalte `build`) — passt, weil es Stufen, Gerüst oder Treiber der E2E-Suite betrifft. Bleibt: steht in der Spalte „Bauen“.
- `testing/44` — E2E Job 02 „Sehen, wo ich gebraucht werde“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/45` — E2E Job 03 „Mit einer Session arbeiten“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/46` — E2E Job 04 „Projektdateien lesen und ändern“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/47` — E2E Job 06 „Nebeneinander arbeiten“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/48` — E2E Job 07 „Backlog steuern“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/49` — E2E Job 08 „Parallel in Worktrees arbeiten“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/52` — E2E Job 11 „Eine Shell nutzen“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/53` — E2E Job 12 „Nichts verlieren“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/56` — E2E Job 13 „Änderungen nachvollziehen“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/57` — E2E Job 14 „Abläufe für Agenten entwerfen“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/59` — E2E Job 15 „Tastenkürzel nachschlagen“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `testing/60` — E2E Job 16 „Minimap einstellen“ als Journeys — `ready-for-agent` (Spalte `build`) — passt, weil es die Journeys eines Jobs unter `tests/e2e/jobs/` anlegt. Bleibt: steht in der Spalte „Bauen“.
- `architecture/121` — Budget für Start und Beenden — `ready-for-agent` — passt, weil es einen neuen E2E-Fall oder Leistungsvertrag in der E2E verlangt. Bleibt: gehört zu den Plänen „Kern und Client“ und „12-Factor“ unter `architecture`; PR #49 ist gemergt (94b02eb4a), das Ticket kann beginnen.
- `updates/06` — E2E: Update gegen einen lokalen Feed — `needs-triage` — passt, weil es einen neuen E2E-Fall oder Leistungsvertrag in der E2E verlangt. Bleibt: E2E-Fall einer Fachfunktion.
