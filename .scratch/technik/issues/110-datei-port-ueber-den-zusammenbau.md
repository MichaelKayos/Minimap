---
stage: verify
---
# 110: Datei-Port über den Zusammenbau einspritzen

**What to build:** 13 Module importieren das Objekt `environmentFiles` direkt aus `adapters/node-files/text-files`; kein Aufrufer nennt den Typ `EnvironmentFiles`, und `app/compose.ts` verdrahtet ihn nicht. Der Port wird im Zusammenbau erzeugt und übergeben.

**Type:** task

**Blocked by:** 109

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.1. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `AppParts` in `app/compose.ts` bekommt `files: EnvironmentFiles`; `host-parts.ts` liefert den Node-Adapter, der E2E-Einstieg denselben.
- Die Routen und Funktionen bekommen `files` als Abhängigkeit wie heute `platform` und `cli`.
- Lint: `src/main/adapters/node-files/**` ist nur aus `src/main/app/**` importierbar (Typen überall).
- Die Unit-Tests nutzen einen Fake im Speicher statt `vi.mock` auf den Adapter, wo das den Test kürzer macht.

## Abnahmekriterien

- [x] Kein Wert-Import aus `adapters/node-files` außerhalb von `src/main/app/` und dem Adapter selbst (Lint mit Test).
- [x] Ein Unit-Test einer Board-Route läuft gegen einen Fake des Ports ohne Dateisystem.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.1.
- 2026-12-09, umgesetzt (fund/technik-110). `npm run check` grün (`VITEST_MAX_WORKERS=1`, Linux), `npm run quality:change -- --base feature/fundament` Exit 0 ohne neuen Befund (nur eine Komplexitätswarnung im Test-Fake `tests/fakes/memory-files.ts`, Testdateien gaten nicht). Nicht auf Windows, macOS und nicht im E2E geprüft; der E2E-Einstieg `tests/e2e/main.ts` ist angepasst, aber nicht gelaufen.
- Abweichung vom Entwurf: Die Module bekommen `files` nicht als Parameter, sondern über `src/main/environment-files.ts` (`provideEnvironmentFiles` im Zusammenbau, `environmentFilesPort()` beim Aufruf), wie `system-host.ts` und `window-registry.ts`; das Durchreichen bis in jede Funktion bleibt technik/124 (provide/init-Setter). `AppParts` hat `files: EnvironmentFiles`, `host-parts.ts` und `tests/e2e/main.ts` liefern den Node-Adapter (`tests/e2e/main-real.ts` über `hostParts`).
- Der Lint steht schon seit codebase-quality/67 (Adapter nur als Typ außerhalb von `app/`, Test in `tests/lint/grenzen.test.ts`); neu ist, dass die 13 Einträge in `eslint-suppressions.json` entfallen (37 auf 24 Dateien, `templates.ts` behält einen anderen Verstoß); Deckel in `tests/lint/unterdrueckungen.test.ts` gesenkt.
- Tests: `tests/unit/main/setup-files.ts` (Setup des Projekts `node`) setzt vor jedem Test den Node-Adapter, damit die bestehenden Tests auf Platte unverändert laufen; er lädt ihn erst im Test, damit ein `vi.mock` auf `node:fs` der Testdatei gilt. Neuer Fake `tests/fakes/memory-files.ts` (nur Lesen, anderes wirft) und `tests/unit/main/workflow/read-memory.test.ts` lesen das Board ohne Dateisystem. Es ist ein Test von `readWorkflow`, nicht einer Route aus `ipc/routes/workflow.ts`: Deren Test ersetzt die ganze Fachschicht per `vi.mock`, ein Fake am Port hilft dort nicht.
- 2026-12-09, Review: zurück in den Bau. Das erste Kriterium hält nicht: `src/main/git/branch.ts` importiert weiter Werte aus `adapters/node-files/git-files` (`locateGit`, `nodeGitFiles`) und reicht `nodeGitFiles` per `export … from` weiter, das `git/branch-watch.ts` als Vorgabe nutzt. Der Lint meldet das, es ist nur unterdrückt (`eslint-suppressions.json`, `src/main/git/branch.ts`, `count: 2`, steht noch im Deckel von `tests/lint/unterdrueckungen.test.ts`). Das Kriterium nennt `adapters/node-files` als Ganzes, nicht nur `text-files`. Fehlt: `GitFiles` ebenfalls über den Zusammenbau (`nodeGitFiles` aus `host-parts.ts` bzw. dem E2E-Einstieg), `locateGit` nicht mehr als Wert aus dem Adapter (technik/131 will es nach `src/shared` ziehen; bis dahin z. B. über den Port), Eintrag von `git/branch.ts` aus den Unterdrückungen und dem Deckel streichen. (`adapters/claude-data/settings.ts` importiert `git-files` ebenfalls, liegt aber selbst unter `adapters/` und fällt nicht unter das Kriterium.)
  Geprüft und in Ordnung: Die 13 entfernten Einträge in `eslint-suppressions.json` gehören genau zu den 13 umgestellten Modulen, der Deckel ist passend gesenkt (37 auf 24), `templates.ts` behält nur den Import von `adapters/chokidar`. Kein Test geschwächt oder gestrichen, keine neue Unterdrückung, kein `eslint-disable` oder `fallow-ignore`. `tests/unit/main/setup-files.ts` setzt vor jedem Test nur, was vorher der direkte Import lieferte; er verdeckt im Code nichts, weil `compose` `files` aus `AppParts` (Pflichtfeld, Typprüfung) vor allen Routen setzt, `src/main/index.ts` und beide E2E-Einstiege es liefern und `environmentFilesPort()` nur zur Laufzeit, nie beim Laden gerufen wird; ein fehlendes `provide` wirft laut. `npx vitest run` auf `tests/lint`, `tests/unit/main/workflow`, `…/explorer`, `…/setup`: 38 Dateien, 411 grün. `npm run check` und E2E grün im Wellenlauf bei 5b1443a (enthält diesen Commit).
  Abweichungen angenommen: Getter `environmentFilesPort()` statt Parameter genügt "über den Zusammenbau einspritzen" für diese Welle, weil `compose` den Port setzt und kein Modul den Adapter kennt; technik/124 fordert per Lint-Test, dass keine exportierte `provide…`-Funktion bleibt, und erfasst damit auch `provideEnvironmentFiles` (dort in der Liste der Setter ergänzen). Der Test gegen den Fake gilt `readWorkflow`, die Fachschicht hinter der Board-Route, nicht `ipc/routes/workflow.ts`; das trifft die Absicht (Port als Naht ohne Dateisystem), Kriterium 2 bleibt angehakt.
- 2026-12-09, Nacharbeit aus dem Review (fund/technik-110b). `GitFiles` kommt jetzt wie `files` aus dem Zusammenbau: `AppParts.gitFiles`, `compose` setzt es über `src/main/git-files.ts` (`provideGitFiles`, `gitFilesPort()`), `host-parts.ts` und `tests/e2e/main.ts` liefern `nodeGitFiles`. `locateGit` und die Schnittstelle `GitFiles` stehen im neuen Port `src/main/ports/git-files.ts` (mit der kleinen Schnittstelle `GitPaths` statt `node:path`, weil Ports keine Node-Module importieren; `files` und `paths` sind dort Pflicht); der Adapter `adapters/node-files/git-files.ts` hat nur noch `nodeGitFiles`. technik/131 zieht `locateGit` später nach `src/shared`. `git/branch.ts` importiert nichts mehr aus Adaptern und reicht `nodeGitFiles` nicht mehr weiter; `readGitBranch` nimmt `files` als Pflichtparameter, `watchGitBranch` holt es standardmäßig über `gitFilesPort()`. `adapters/claude-data/settings.ts` bleibt bei `nodeGitFiles` als Vorgabe. Eintrag `src/main/git/branch.ts` aus `eslint-suppressions.json` und dem Deckel gestrichen (23 Dateien). Neu in `provide…`-Setter-Liste für technik/124: `provideGitFiles`.

