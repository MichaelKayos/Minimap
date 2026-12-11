/**
 * Aufräumen und Eintrag entfernen (worktree-management/11, Spec Q4, Q17, Q18,
 * Q25, Q30): wann Minimap „Aufräumen“ anbietet, was der Hauptprozess vor dem
 * ersten Schritt frisch prüft, welche Einträge `git worktree prune` entfernt
 * und welche ignorierten Dateien verloren gehen. Reine Funktionen; Fälle in
 * `fixtures/git/worktree-cleanup.json`.
 */
import { parseIgnoredEntries } from './worktree-include'
import type { WorktreeEntry } from './worktree-output'
import type { WorktreeState } from './worktrees'

/**
 * Warum Aufräumen nicht geschah oder nur halb. Vor dem ersten Schritt:
 * `unknown` kein Worktree dieses Fensters, `changed` nicht mehr
 * zusammengeführt und sauber, `running` eine Session läuft darin, `locked`
 * fremd gesperrt (Minimap löst nur die eigene Sperre), `unmerged`
 * nicht im HEAD des Hauptordners enthalten (daran misst `branch -d`), `git`
 * Git sagte nichts Lesbares oder verweigerte das Entsperren. Danach:
 * `remove-refused` Git verweigerte `worktree remove` (der Worktree bleibt und
 * ist wieder gesperrt), `timeout` es lief zu lange (der Ordner kann halb
 * gelöscht sein), `branch-kept` der Worktree ist weg, `branch -d` verweigerte.
 */
export const CLEAN_UP_REASONS = [
  'unknown',
  'changed',
  'running',
  'locked',
  'unmerged',
  'git',
  'remove-refused',
  'timeout',
  'branch-kept'
] as const
export type CleanUpReason = (typeof CLEAN_UP_REASONS)[number]

/**
 * Warum „Eintrag entfernen …“ nicht oder nur halb geschah: `unknown` die
 * Umgebung ist nicht der Hauptordner eines Repos, `changed` die Einträge sind
 * nicht mehr die bestätigten (`prune` lässt sich nicht auf einzelne
 * beschränken), `git` Git sagte nichts Lesbares oder verweigerte Entsperren
 * oder `prune` (was Minimap entsperrt hatte, ist wieder gesperrt), `kept`
 * `prune` lief, ließ aber bestätigte Einträge stehen (etwa fremd gesperrte, die
 * Git vor 2.31 nicht als gesperrt meldet), `unconfirmed` `prune` lief, danach
 * sagte Git nichts Lesbares: Was entfernt ist, ist offen.
 */
export const REMOVE_ENTRIES_REASONS = ['unknown', 'changed', 'git', 'kept', 'unconfirmed'] as const
export type RemoveEntriesReason = (typeof REMOVE_ENTRIES_REASONS)[number]

/**
 * „Aufräumen“ anbieten (Q4, Q17): zusammengeführt und keine Session läuft
 * darin. „Zusammengeführt“ heißt schon sauber: Ungespeicherte Änderungen gehen
 * im Zustand vor (`worktreeState`).
 */
export function cleanUpOffered(state: WorktreeState | null | undefined, running: number): boolean {
  return state?.kind === 'merged' && running === 0
}

/** Was der Hauptprozess unmittelbar vor dem ersten Schritt feststellt. */
export interface CleanUpFacts {
  /** Der Zustand, frisch aus Ordner, `git status` und `rev-list --count`. */
  state: WorktreeState | null
  /** Läuft eine Session darin? */
  running: boolean
  /** Meldet Git ihn als gesperrt (ab 2.31)? */
  locked: boolean
  /** Hat Minimap ihn angelegt (und mit `--lock` gesperrt)? Nur dann löst sie seine Sperre. */
  own: boolean
  /** Enthält der HEAD des Hauptordners den Branch (`merge-base --is-ancestor`)? `undefined`: nichts Lesbares. */
  mergedIntoMain: boolean | undefined
}

/**
 * Warum nicht aufgeräumt werden darf; `undefined`: darf. Geprüft wird alles,
 * bevor sich etwas ändert: Scheitert ein Schritt erst danach, ist schon etwas
 * weg. Eine fremde Sperre löst Minimap nie (`locked`). Darum auch `unmerged`: `branch -d` misst am HEAD des Hauptordners (die
 * Branches haben keinen Upstream), nicht an der gemerkten Basis. Nach einem
 * Squash-Merge (Q37) enthält kein HEAD die Commits des Branches; dann zählt der
 * frische Vergleich der Dateien, und `branch -D` löscht ihn (`branchDeletion`).
 */
export function cleanUpRefusal({
  state,
  running,
  locked,
  own,
  mergedIntoMain
}: CleanUpFacts): CleanUpReason | undefined {
  if (state?.kind !== 'merged') return 'changed'
  if (running) return 'running'
  if (locked && !own) return 'locked'
  if (state.squash) return undefined
  if (mergedIntoMain === undefined) return 'git'
  return mergedIntoMain ? undefined : 'unmerged'
}

/**
 * Wie Aufräumen den Branch löscht: `safe` mit `branch -d` (Git löscht nur einen
 * zusammengeführten), `force` mit `branch -D` nur, wenn der frische Zustand den
 * Squash-Merge bestätigt (Q37, ADR 0016). Nie nach dem, was die Seite meint.
 */
export function branchDeletion(fresh: WorktreeState): 'safe' | 'force' {
  return fresh.kind === 'merged' && fresh.squash ? 'force' : 'safe'
}

/** Ein Eintrag aus `git worktree list` mit dem, was Minimap dazu weiß. */
interface PruneInput extends Pick<WorktreeEntry, 'path' | 'branch' | 'locked'> {
  /** Gibt es den Ordner? */
  folder: boolean
  /** Hat Minimap ihn angelegt (und damit gesperrt)? */
  own: boolean
}

/**
 * Ein Eintrag, den „Eintrag entfernen …“ entfernt. `unlock`: erst die Sperre
 * lösen versuchen; `locked`: Git meldet die Sperre, ein Nein beim Entsperren
 * hält dann auf.
 */
export interface PruneCandidate {
  path: string
  branch: string | null
  unlock: boolean
  locked: boolean
}

/** Ohne Ordner und nicht fremd gesperrt: ein Eintrag für „Eintrag entfernen …“, im Menü wie in der Rückfrage. */
export function isPruneCandidate({ folder, locked, own }: Pick<PruneInput, 'folder' | 'locked' | 'own'>): boolean {
  return !folder && (!locked || own)
}

/**
 * Die Einträge, die nach dem Lösen der eigenen Sperren `git worktree prune`
 * entfernt (Q30): alle ohne Ordner, außer fremd gesperrten. Ein vorhandener
 * Ordner bleibt immer. Vor Git 2.31 meldet die Liste keine Sperre: Einen
 * eigenen versucht Minimap dann trotzdem zu entsperren; ein fremd gesperrter
 * gilt als Kandidat, `prune` lässt ihn aber stehen (das meldet `kept`).
 */
export function pruneCandidates(entries: readonly PruneInput[]): PruneCandidate[] {
  return entries
    .filter(isPruneCandidate)
    .map(({ path, branch, locked, own }) => ({ path, branch, unlock: locked || own, locked }))
}

/** Sind es genau die bestätigten Einträge, keiner mehr und keiner weniger? Ohne Eintrag nie. */
export function sameEntries(confirmed: readonly string[], candidates: readonly { path: string }[]): boolean {
  const wanted = new Set(confirmed)
  return candidates.length > 0 && wanted.size === candidates.length && candidates.every(({ path }) => wanted.has(path))
}

/**
 * Die ignorierten Dateien aus `git ls-files --others --ignored --exclude-standard
 * --directory --no-empty-directory -z` für die Rückfrage: ganz ignorierte Ordner
 * als `name/`. Gelesen wie bei der Vorbereitung (`parseIgnoredEntries`), auch
 * ohne Pfade, die den Ordner verlassen.
 */
export function ignoredFilesOf(output: string): string[] {
  return parseIgnoredEntries(output).map(({ path, folder }) => (folder ? `${path}/` : path))
}
