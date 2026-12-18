# Übergabe: Bau von Git Integration (unterbrochen am 2026-12-13)

Der Lauf nach `.claude/skills/implement-feature/SKILL.md` wurde nach Welle 2 auf Wunsch des Nutzers angehalten. Dieses Dokument reicht, um ihn in einer neuen Session fortzusetzen.

## Stand in einem Satz

ADR (02), Aktionsschicht (04) und die nur lesende Git-Leiste (git/06) sind gebaut und auf `feature/git-integration` zusammengeführt, `check:fast` ist grün. Welle 3 (05, 10) wurde mitten im Bau abgebrochen; die Teilstände liegen als WIP-Commits auf eigenen Branches. Die Wellen 4 und 5 und die Schritte 5–8 des Skills (Prüfen, Review, Politur, Übergabe) fehlen.

## Branches und Orte

| Was | Wo |
|---|---|
| Integrationsbranch | `feature/git-integration`, Worktree `.claude/worktrees/git-integration` |
| Branch des Nutzers | `feature/gitintegration` (Hauptordner). **Nicht nachgezogen**: die Session durfte Git nur im eigenen Worktree ausführen. Nachziehen im Hauptordner: `git merge --ff-only feature/git-integration` |
| Start des Laufs (Basis für `quality:change`) | `f73fc47f2` |
| Teilstand 05 | Branch `wave/gi-05`, ein Commit `47752e78e` (WIP, ungeprüft) |
| Teilstand 10 | Branch `wave/gi-10`, ein Commit `a4e24249e` (WIP, ungeprüft) |

Nichts ist gepusht.

## Entscheidungen dieses Laufs

Alle in [`spec.md`](spec.md) bzw. [`../git/spec.md`](../git/spec.md):

- **I25:** „Auschecken“ eines Remote-Branches nutzt `git switch --track` (zweite erlaubte Änderung der Git-Konfiguration neben `push -u`).
- **I26:** git/06 wurde in diesem Lauf mitgebaut (Welle 1).
- **G6:** ⌘⇧G / Strg+Umschalt+G öffnet und schließt die Git-Leiste; „Zurück zum Raster“ liegt jetzt auf ⌘⇧R / Strg+Umschalt+R.
- Ergebnis kommt auf `feature/gitintegration` (Antwort des Nutzers); gebaut wurde auf `feature/git-integration`, siehe oben.
- Umfang: alle Tickets 02, 04–11 plus git/06. Alle stehen auf `ready-for-agent`.

## Tickets

| Ticket | Welle | Stand | Commits |
|---|---|---|---|
| [02 ADR](issues/02-adr-schreibende-git-befehle.md) | 1 | gebaut, `stage: build`, alle Kriterien abgehakt | `660c7e0ee` |
| [git/06 Git-Leiste](../git/issues/06-git-leiste-mit-verlauf.md) | 1 | gebaut, `stage: build` | `c260dcb1f`, `e03b21d9b`, `9fda43db7`, Merge `6a6417b18` |
| [04 Git-Aktionen](issues/04-git-aktionen-ausfuehren.md) | 2 | gebaut, `stage: build`; Kriterien 2 und 4 offen (zeigt erst die Oberfläche, siehe unten) | `c1fdc30d7` … `1800dac9a` |
| [05 Vormerken, Commit, Amend](issues/05-vormerken-und-commit.md) | 3 | angefangen, WIP auf `wave/gi-05` | `47752e78e` |
| [10 Stashes](issues/10-stashes.md) | 3 | angefangen, WIP auf `wave/gi-10` | `a4e24249e` |
| [08 Fetch, Pull, Push](issues/08-fetch-pull-push.md) | 4 | offen | – |
| [06 Verwerfen](issues/06-aenderungen-verwerfen.md) | 4 | offen | – |
| [07 Nachricht von Claude](issues/07-commit-nachricht-von-claude.md) | 5 | offen | – |
| [09 Divergenz und Konflikte](issues/09-pull-divergenz-und-konflikte.md) | 5 | offen | – |
| [11 Branches](issues/11-branches.md) | 5 | offen | – |

Wellenplan (höchstens zwei Schreiber gleichzeitig; Rechner 12 Kerne, 32 GB, etwa 13 GB frei gemessen):

- Welle 3: 05, 10 (beide brauchen 04 und git/06)
- Welle 4: 08 (braucht 05), 06 (braucht 05). Beide fassen die Leiste an: Regel „nur hinzufügen, nichts umbauen“.
- Welle 5: 07 (braucht 05), 09 (braucht 08), 11 (braucht 10); in zwei Gruppen.

## Die WIP-Teilstände

Beide wurden mitten in der Arbeit abgebrochen, **ungeprüft**: kein `check:fast`, Tests unvollständig, Inhalt nicht durchgesehen. Vor der Weiterverwendung lesen.

- **`wave/gi-05`:** `GitCommitField.vue`, `GitStageButton.vue`, `git-bar/commit-rules.ts`, `stores/git-commit.ts`, `src/shared/git-commit-commands.ts`, Katalog `{de,en}/git-commit.ts`, Tests für `commit-rules` und den Store. Geändert: `GitBar.vue`, `GitChanges.vue`, `GitFileRow.vue`, `AppIcon.vue`, `src/shared/commands.ts`, beide Katalog-Index-Dateien. Der Schreiber war gerade beim Knopf zum Vormerken.
- **`wave/gi-10`:** Lesebefehle für Stashes (Port, Adapter, Fake, `main/git/git-bar.ts`, Route, Vertrag `git-bar.ts`), Leser `src/shared/git/stashes.ts` mit `fixtures/git/stashes.json`, Einstellung `settings.ts` (Zusammenklappen), Katalog `{de,en}/git-stashes.ts`, fünf Testdateien. Noch keine Oberfläche; der Schreiber war bei Vertrag und Route.

Weiterbauen: einen Worktree von dem Branch anlegen (`git worktree add -b feature/git-integration-05 .claude/worktrees/git-integration-05 wave/gi-05`) und dem neuen Schreiber sagen, dass er auf einem ungeprüften Teilstand aufsetzt. Verwerfen: `git branch -D wave/gi-05 wave/gi-10`.

## Was die nächsten Schreiber wissen müssen

Aus den Berichten der Schreiber; vor dem Verlassen darauf im Code prüfen.

**Aktionsschicht (04):**

- `useGitActionsStore()` in `src/renderer/src/stores/git-actions.ts`: `run(action)` → `{ ok: true } | { ok: false, reason, gitMessage? }`; `needsGuard(action)`; `sessionsInFolder()` → `[{ id, title, status }]`.
- Aktionen in `src/shared/git/git-actions.ts`. Gründe (geschlossen, 12): `refused`, `busy`, `missing`, `worktree`, `failed`, `rejected`, `conflict`, `diverged`, `no-upstream`, `not-merged`, `local-changes`, `cancelled`. Wort dazu: `m().gitActions.reasons[reason]`; Rückfrage bei Sessions: `m().gitActions.sessionsWorking(n)`.
- Rückfrage bei Sessions (I4) nötig für: switch, track, pull, discard, stash push/apply/pop, merge/rebase abort/continue.
- Terminal (für 08): `running.output` in einem xterm unter der Aktion zeigen, sobald `running.open` wahr ist; `input()`, `resize()`, `cancel()`.
- Abläufe: `no-upstream` → `push-upstream` (I14); `diverged` → `pull` mit merge/rebase (I8); `conflict` → `abort`/`continue`; `local-changes` beim Wechsel → `stash-push`, dann `switch` (I11, I24); `not-merged` → `delete-branch` mit `force` nach deutlicher Rückfrage; `rejected` beim Push → `force-push` (I22).
- Nach jeder Aktion frischt die Route nur `git.checkout` auf.
- Neue Dateien im Hauptprozess: `src/main/git/git-actions.ts`, `visible-git.ts`, `quiet-actions.ts`; Port `src/main/ports/git-write.ts`; Route `src/main/ipc/routes/git-actions.ts`; Vertrag `src/shared/contract/git-actions.ts`.

**Git-Leiste (git/06):**

- `components/git-bar/GitBar.vue`: Kopf, Scrollbereich, fester Slot `bottom` (für das Commit-Feld).
- `GitBarHeader.vue`: Slots `branch` (Branch-Knopf, 11) und `actions` (Fetch/Pull/Push, 08).
- `GitBarSection.vue`: zuklappbarer Abschnitt mit Slot `actions`. „Stashes“ kommt zwischen `GitChanges` und `GitHistory`.
- `GitChanges.vue`: schon getrennt in Konflikte, „Vorgemerkt“, „Geändert“ (`git-bar/file-rows.ts`). `GitFileRow.vue`: Slot `actions` für Knöpfe beim Überfahren.
- Diff im Feld: Pane-Inhalt `{ kind: 'gitDiff', target }` (`GitDiffPane.vue`), wird nicht im Layout gespeichert.
- Stores `stores/git-working.ts`, `git-history.ts` mit `load()`; Neulesen in `composables/use-git-bar-refresh.ts` (beim Öffnen, bei `git.checkout`/`git.branch`, beim Fokus).
- Einstellung je Ordner `gitBar: { open, width, firstParent, collapsed }` in `src/shared/settings.ts`.
- Lesebefehle als `GitBarCli` in `src/main/ports/git-cli.ts` (`GitCli extends GitWriteCommands, GitBarCli`), umgesetzt in `adapters/git-cli/git-bar-commands.ts`.
- E2E-Fall `tests/e2e/fake/47-git-leiste.e2e.mjs`; die Fake-Stufe beantwortet git aus `git-antworten.json`.

**Abweichungen, die im Review auffallen werden:**

- Im unverpackten Build (Dev, E2E) liegt Electrons `forceReload` jetzt auf ⌘⌥⇧R, damit ⌘⇧R frei ist.
- Die Leiste läuft im obersten Ordner des Checkouts; ist die Umgebung ein Unterordner, zeigt „Änderungen“ das ganze Repo.
- Der Diff einer neuen, nicht verfolgten Datei wird im Hauptprozess gelesen (höchstens 1 MB) und als ganz hinzugefügt gezeigt, weil `git diff --no-index` nicht in ADR 0022 steht.
- Im schmalen Fenster liegt die Leiste ohne Abdunklung über der Arbeitsfläche.
- Nicht gebaut aus dem Clickdummy von git/06: Rechtsklick-Menü, Pfeiltasten im Verlauf, Zeile „Basis main“.

## Technische Stolpersteine dieser Session

- In einer auf einen Worktree beschränkten Session lehnt die Absicherung Git-Befehle ab, die mehr als einen Git-Aufruf enthalten, in denen „git“ im Pfad steht (etwa `git-integration`) oder deren Zielpfad mit `..` oder außerhalb des Worktrees liegt. Worktrees für die Schreiber wurden deshalb im Scratch-Ordner der Session angelegt, Branches als `wave/gi-<NN>`. In einer normalen Session gilt das Schema des Skills (`feature/<area>-<NN>` unter `.claude/worktrees/`).
- `node_modules` des Integrations-Worktrees per `ln -s` in die Schreiber-Worktrees verlinken.
- `npm run check:fast` nach dem Commit prüft nichts; mit `npm run check:fast -- f73fc47f2` laufen die Tests gegen den Start des Laufs. Letzter Stand nach dem Merge von git/06: 681 Testdateien, 7226 bestanden, 26 übersprungen.

## Fortsetzen

In einer neuen Session im Integrations-Worktree:

```
/implement-feature .scratch/git-integration – Lauf fortsetzen nach .scratch/git-integration/handover.md: Welle 3 (05, 10) auf den WIP-Branches wave/gi-05 und wave/gi-10 prüfen und fertig bauen, dann Wellen 4 und 5, dann Schritte 5–8 (check, quality:change gegen f73fc47f2, E2E, Review, Politur, Übergabe). Ergebnis auf feature/gitintegration.
```

Danach im Hauptordner: `git merge --ff-only feature/git-integration`.
