# 08: Worktrees als eigener Bereich der Oberfläche

**What to build:** Klären, ob die Ansicht der Worktrees ein eigener Bereich der Oberfläche wird (`components/worktrees/` und `worktrees/`), und welche Dateien aus `sessions` dorthin ziehen.

**Type:** grilling

**Status:** needs-triage

## Befund

- `src/renderer/src/components/sessions/`: 26 Einträge gehören zur Ansicht der Worktrees (etwa `WorktreeDetails.vue`, `WorktreeDiffPane.vue`, `WorktreeItem.vue`, `WorktreeList.vue`, `worktree-details.css`); der Ordner hat 190 Einträge und ist der größte Komponentenordner (vor `components/workflow/` mit 179).
- `src/renderer/src/sessions/worktree-choice.ts`, `worktree-cleanup.ts`, `worktree-details.ts`, `worktree-facts.ts`, `worktree-list.ts`, `worktree-merge.ts`, `worktree-offers.ts`, `worktree-preparation.ts`: acht reine Module der Worktrees im Bereich `sessions`.
- `docs/architecture.md:77` beschreibt `sessions` als Liste, Baum, Raster, Kacheln, Status, Leseansicht und neue Session; Worktrees kommen dort nicht vor, nur im Eintrag `git-bar` (`:86`).
- PR #49 (gemergt in `94b02eb4a`) hat `components/worktrees/` mit vier Komponenten (`SidebarWorktreeList.vue`, `TicketWorktreeHint.vue`, `WorktreeDialogs.vue`, `WorktreeViewBelow.vue`) und `plugins/worktrees/index.ts` angelegt, aber nichts aus `sessions` umgezogen; `plugins/worktrees/index.ts` importiert weiter `components/sessions/WorktreeTop.vue`. Die Ansicht der Worktrees liegt damit in drei Ordnern.

## Abnahmekriterien

- [ ] Entschieden und im Ticket festgehalten: ob `worktrees` ein Bereich wird, ob er unter `plugins/worktrees/` oder als Bereich neben `sessions` liegt, und welche Dateien umziehen (Liste).
  - Prüfung: critical · Nutzer bestätigt die Entscheidung · manual
- [ ] Der Umzug ist als Folgeticket in diesem Bereich angelegt, eine Session groß.
  - Prüfung: standard · Folgeticket vorhanden · manual
- [ ] Die Tabelle der Bereiche in `docs/architecture.md` nennt die Entscheidung.
  - Prüfung: standard · Zeile vorhanden · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Der Blocker im zweiten Kriterium ist entfallen; die Kern-Erweiterung „Worktrees“ hält nur die Verwaltung, die Liste der Worktrees und ihr Store bleiben im Kern.
