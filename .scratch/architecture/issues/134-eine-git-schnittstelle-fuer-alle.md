# 134: Eine Git-Schnittstelle für alle Verbraucher

**What to build:** Wer im Hauptprozess Git braucht, bekommt eine Schnittstelle der Erweiterung `git` und nichts sonst. Die Logik unter `src/main/git/` und die rohen Ports `GitCli`, `GitBarCli` und `GitWriteCommands` sind Innenleben der Erweiterung. Ein Lint-Test hält das fest.

**Type:** task

**Blocked by:** 130, 131, 132

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E6). Bestandsaufnahme vom 19. Dezember 2026 unter Comments.

## Entscheidungen

Nutzer, 19. Dezember 2026: Am Ende gibt es eine klare Schnittstelle zu Git, und alle Verbraucher nutzen sie. Kein Wildwuchs. Die Umsetzung ist ein Vorschlag des Orchestrators:

- **Port `Git`** in `src/main/ports/git.ts`, gegliedert nach Aufgaben, nicht nach Git-Befehlen:
  - `worktrees`: Auflisten, Beobachten, Anlegen, Vorbereiten, Aufräumen, Ticket- und Agenten-Worktree. Heute heißt das `Worktrees`, `WorktreePreparation` und `SetupApprovals`.
  - `checkout`: Stand, Branch, Head, `settled`. Heute `readCheckout` und `readSettledCheckout`.
  - `review`: Diff, Text, Kopf eines Tickets, angenommene Dateien. Heute `reviewHead`, `fileReviews`, `acceptedFiles` und `reviewRead`/`reviewDiff`/`reviewText`.
  - `workflow`: die Schreibschritte der Workflows (`workflowSafe`, `workflowTip`, `workflowIndex`, `workflowMerge`, `workflowRebase`, `workflowCommit`), dazu `isMerged`, `changedFiles`, `head` und `currentBranch`.
  - `nativeFolders`: `claim` und `claimWriter`.
  - `inbox`: `trackedInbox` und `listWorktrees`.
  
  Ergebnisse kommen aus einer geschlossenen Menge (`{ value } | Refused<GitReason>`) statt `null`/`undefined`-Wächtern oder rohem `GitRun`. Die Wortmengen aus `src/shared/git/*` bleiben. Es kommen keine neuen Git-Befehle dazu; dafür gilt die ADR-Regel von `GitWriteCommands`.
- **Gebaut wird der Port im Hauptteil der Erweiterung `git`.** Der Zusammenbau (`compose.ts`) gibt ihn an Autopilot, Sessions, Workflows, Inbox, Review und Routen weiter, die ihn heute schon per Injektion bekommen. Die Git-Leiste und die Routen der Erweiterung nutzen intern weiter `src/main/git`.
- **Regel**, festgehalten in `.fallowrc.main.jsonc` und `.fallowrc.jsonc` und geprüft in `tests/lint/ordner-des-hauptprozesses.test.ts` mit Zeilen „verboten“ und „erlaubt“:
  - `src/main/git/**` importieren nur `src/main/ipc/plugins/git/**` und die eine Zusammenbau-Datei der Erweiterung.
  - `GitCli`, `GitBarCli` und `GitWriteCommands` importieren nur `src/main/git/**`, deren Adapter und diese Zusammenbau-Datei.
  - Die heutigen Ausnahmen für `workflow`, `independent-review` und `assembly` entfallen.
- **Renderer:** Außerhalb von `plugins/git/`, `components/git-bar/` und `stores/git-*` kommt Git nur über `api.git*` und die Stores der Erweiterung. Fenster wie `GitDiffPane` und `WorktreeReview` meldet die Erweiterung als Fenster an; `LayoutPane.vue` importiert sie nicht mehr direkt.
- `pathRulesFor` ist keine Git-Funktion und zieht nach `src/shared/util` oder `src/main/platform`.

## Abnahmekriterien

- [ ] Der Port `Git` steht in `src/main/ports/git.ts`. Seine Konformitätssuite unter `tests/unit/main/ports/` läuft gegen die echte Umsetzung und gegen den Fake unter `tests/fakes/`.
  - Prüfung: critical · Konformitätstest · test
- [ ] Kein Modul außerhalb der Erweiterung `git` importiert `src/main/git` oder die rohen Git-Ports. Der Lint-Test schlägt bei einer Probe mit so einem Import fehl. `fallow` meldet keine Grenzverletzung.
  - Prüfung: critical · `tests/lint/ordner-des-hauptprozesses.test.ts` mit Proben, `npm run quality:change` · test
- [ ] Autopilot, Sessions und native Sessions, Workflows (`src/main/workflow/`, `src/main/workflows/`), Inbox, unabhängiges Review, Erweiterungswerkzeuge und alle Routen nutzen den Port. Ihr Verhalten bleibt gleich.
  - Prüfung: critical · bestehende Unit-Tests grün ohne gelockerte Zusicherung, betroffene E2E-Journeys in der CI · test
- [ ] Im Renderer gilt dieselbe Regel, geprüft von einem Lint-Test. Git-Fenster kommen über die Anmeldung der Erweiterung.
  - Prüfung: standard · Lint-Test · test
- [ ] `docs/architecture.md` beschreibt den Port als einzigen Weg zu Git. `docs/howto/neue-kern-erweiterung.md` nennt Git als Vorbild für „Dienst einer festen Erweiterung“.
  - Prüfung: standard · Review · manual

## Comments

2026-12-19 (Orchestrator), Bestandsaufnahme: `src/main/git/index.ts` ist schon der einzige Eingang (architecture/108). Direkt importieren ihn heute:
- in `src/main/app/`: `worktree-parts.ts`, `native-lifecycle.ts`, `workflow-actors.ts`, `wire-reviews.ts`, `autopilot-parts.ts`;
- `src/main/independent-review/review-material.ts`;
- in `src/main/workflow/`: `return-sources.ts`, `review-parts.ts`;
- in `src/main/ipc/routes/`: `all.ts`, `git.ts`, `git-actions.ts`, `git-bar.ts`, `shell.ts`, `workflow-runs.ts`, `worktree-holds.ts`, `worktrees.ts`;
- in `src/main/ipc/plugins/`: `inbox/parts.ts`, `extension-tools.ts`, `extension-development.ts`.

Den rohen Port `GitCli` nutzen außerdem:
- `src/main/workflows/git/*`, `src/main/workflows/triggers/sources.ts`;
- in `src/main/workflow/`: `assignment.ts`, `return-sources.ts`, `review-parts.ts`;
- in `src/main/agent-inbox/`: `coordinator.ts`, `inbox-root.ts`;
- `src/main/ipc/plugins/inbox/*`;
- in `src/main/ipc/routes/`: `all.ts`, `git-writer.ts`;
- `src/main/adapters/inbox-stdio/launch.ts`.

Außerhalb der Adapter startet niemand Git direkt. Die Lese-Wörter stehen in `src/shared/git/*`.
