---
stage: verify
---

# 36: Neue Vorlagenvariablen: Branch, Feature und weitere

**What to build:** Die entschiedenen neuen Variablen (Q12: `branch`, `base`, `feature`, `feature-ordner`, `epic-titel`, `projekt`, `umgebung`, `datum`, `sprache`, `anbieter`, `modell`, `ticket-titel`, `ticket-status`, `ticket-typ`, `spalte`) kommen als Einträge ins Verzeichnis, mit Resolver und Text; `branch` und `base` gelten überall, wo ein Git-Repository ist.

**Type:** task

**Blocked by:** 34

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Jede Variable aus Q12 ist ein Eintrag mit Resolver und Beschreibung; `projekt`/`project` vereint `{{project}}` der Setup-Vorlagen; der Test aus 34 deckt sie ohne Änderung des Tests ab.
  - Prüfung: standard · Test über das Verzeichnis · manual
  - Beleg: test · registry.test.ts deckt die neuen Variablen ohne Änderung ab · 7d8ee0892
- [x] `branch` und `base` außerhalb von Worktrees: der Hauptprozess liest sie über den Git-Port in den `TemplateContext`; ohne Repository leer; im Worktree wie heute.
  - Prüfung: standard · Tests mit Fake-Git: Repository, Worktree, kein Repository · manual
  - Beleg: test · start-context.test.ts, branch-and-base.test.ts: Repository, Worktree, ohne Repository mit Ersatz-Git · 7d8ee0892
- [x] Die eingebauten Vorlagen bleiben im Text gleich; die neuen Variablen stehen für Benutzervorlagen und Prompttexte bereit. Kein Eintrag aus Erweiterungen (Q12).
  - Prüfung: review · Unterschied der Vorlagen im Commit · manual
  - Beleg: commit · builtin-templates.ts nur Kommentar geändert · b59a18dd0
- [x] Eintrag in `docs/breaking-changes.md`, falls eine Benutzervorlage einen jetzt belegten Namen als Text enthielt.
  - Prüfung: standard · Inhalt verglichen · manual
  - Beleg: commit · docs/breaking-changes.md „Neue Vorlagenvariablen“ · 9ca79a7f6

## Comments

- 2026-12-21 (Umsetzung, Writer): Die 15 Variablen aus Q12 stehen im Verzeichnis, je Kontext eine Datei: `ticket.ts` (`ticket-titel`, `ticket-status`, `ticket-typ`, `spalte` als Titel der Spalte nach `columnOf`), `feature.ts` (`feature`, `feature-ordner`), `epic.ts` (`epic-titel`: im Epic sein Titel, sonst der Titel aus `epic:` des Features über `config.epics`, ohne Eintrag die ID), neu `git.ts` (`branch`, `base`, aus `worktree.ts` verschoben), `environment.ts` (`projekt`/`project`, `umgebung`), `app.ts` (`datum`, `sprache`), `provider.ts` (`anbieter`, `modell`); Beschreibungen unter `templateVariables` in de/en; Beispielwerte in `fixtures/vorlagenvariablen/kontext.json`. `registry.test.ts` deckt sie ohne Änderung ab. `projekt`/`project` behält die ID `project` und gilt in Setup-Vorlagen (`setup?.project`) und beim Start (Ordnername der Umgebung). **`name`:** bleibt ein eigener Eintrag (ID `name`, Resolver wie bisher: im Feature dessen Titel, im Epic dessen Titel), kein Alias von `feature` oder `epic-titel`; als Alias beider gehörte ein Name zwei Variablen, was die Prüfung auf Kollisionen zu Recht ablehnt. **Neues `use` `start`:** der Schritt jedes Starts im Hauptprozess (`main/sessions/start-context.ts`, `fillStartInput`, ersetzt `prepareStartInput` aus `direct-start.ts`) setzt `worktree`, `branch`, `base`, `projekt`, `umgebung`, `datum`, `sprache`, `anbieter`, `modell` ein (`shared/template-variables/start.ts`). Grund: Ein `use` bekommt eine Variable nur, wenn jeder Aufrufer ihren Wert mitgibt; sonst würde die Sitzungsvorlage im Renderer sie leeren, bevor der Start sie kennt. So bleibt `{{branch}}` in einer Ticket-Vorlage stehen und füllt sich beim Start. `fillWorktreePlaceholders` (`use` `worktree`, Vorlage „Zusammenführen …“) bleibt gleich. **Branch und Basis außerhalb von Worktrees:** `main/sessions/branch-and-base.ts` (im Ordner der Sessions, nicht in `git/`: ein Import ins Innere einer anderen Funktion verstieße gegen architecture/108) liest über den Git-Port nur mit vorhandenen Lesebefehlen (`currentBranch`, `listBranches`, `remoteBranches`), kein neuer Befehl; Basis ist der Standard-Branch von `origin` (`origin/HEAD`), sonst `main`, sonst `master` (`mainBranchOf` in `shared/git/branches.ts`); ohne Repository leer; im Worktree die Werte des Worktrees ohne Git-Aufruf. Git wird nur gefragt, wenn der Prompt `{{branch}}` oder `{{base}}` nennt; ein Fehler leert nur die Werte. Neue optionale Abhängigkeit `gitCli` in `NewSessionDependencies`: die Route reicht sie über `...parts` schon durch, Autopilot (`compose.ts`) und Workflow-Start (`workflow-actors.ts`) bekommen sie neu; ein Test über `startNewSession` prüft den Prompt an der CLI. **Kontext gefüttert:** Board-Session bekommt `config` (für `{{epic-titel}}`), der Autopilot liest Titel und Epic des Features aus `spec.md` (`featureInfo`), damit `{{feature}}`/`{{epic-titel}}` dort nicht leer werden; `PromptTicket` hat optional `title`, „Neues Ticket“/„Neuer Bug“ gibt den eingegebenen Titel für die Vorschau mit. Nicht eingetragen: `use` `cli` (Q17) und ein `use` für Prompttexte bleiben für 33/35/15. Eingebaute Vorlagen unverändert (nur der Kommentar in `builtin-templates.ts` nennt die neuen Variablen). Eintrag in `docs/breaking-changes.md` (belegte Namen in Benutzervorlagen und getippten Prompts). Tests: `tests/unit/shared/template-variables/new-variables.test.ts`, `tests/unit/main/sessions/branch-and-base.test.ts` (Fake-Git: Repository, ohne origin/HEAD, detached, kein Repository), `tests/unit/main/sessions/start-context.test.ts` (Repository, Worktree, kein Repository, kein Git-Aufruf ohne Platzhalter, wörtlicher Prompt).
- 2026-12-23 (Übergabe zur Prüfung): gebaut in b59a18dd0, 9133d79b7, 9ca79a7f6, 38219125d. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 4 von 4; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Von Hand prüfen: `{{branch}}` in einem getippten Prompt in „Neue Session“ außerhalb eines Worktrees; `{{epic-titel}}` aus dem Autopiloten.
