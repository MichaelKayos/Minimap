/**
 * Aufräumen und Eintrag entfernen (worktree-management/11, Spec Q4, Q17, Q18,
 * Q25, Q30): wann Minimap „Aufräumen“ anbietet, was der Hauptprozess vor dem
 * ersten Schritt frisch prüft, welche Einträge `git worktree prune` entfernt
 * und welche ignorierten Dateien verloren gehen. Reine Funktionen; Fälle in
 * `fixtures/git/worktree-cleanup.json`.
 */
import { parseIgnoredEntries } from './worktree-include'
import type { WorktreeEntry } from './worktree-output'
import type { WorktreeState, WorktreeView } from './worktrees'

/**
 * Warum Aufräumen nicht geschah oder nur halb. Vor dem ersten Schritt:
 * `unknown` kein Worktree dieses Fensters, `changed` nicht mehr
 * zusammengeführt und sauber, `running` eine Session läuft darin, `stop-failed` eine freie Session ließ
 * sich nicht beenden (oder lief nach der Frist noch), `locked`
 * fremd gesperrt (Minimap löst nur die eigene Sperre), `base-elsewhere` die
 * Basis ist nicht im Hauptordner ausgecheckt (Q39), `unmerged` nicht im HEAD
 * des Hauptordners enthalten (daran misst `branch -d`), `git`
 * Git sagte nichts Lesbares oder verweigerte das Entsperren. Danach:
 * `remove-refused` Git verweigerte `worktree remove` (der Worktree bleibt und
 * ist wieder gesperrt), `timeout` es lief zu lange (der Ordner kann halb
 * gelöscht sein), `branch-kept` der Worktree ist weg, `branch -d` verweigerte.
 */
export const CLEAN_UP_REASONS = [
  'unknown',
  'changed',
  'running',
  'stop-failed',
  'locked',
  'base-elsewhere',
  'unmerged',
  'git',
  'pr-protected',
  'remove-refused',
  'timeout',
  'branch-kept'
] as const
export type CleanUpReason = (typeof CLEAN_UP_REASONS)[number]

/**
 * Warum „Branch löschen …“ nach `branch-kept` nicht geschah
 * (worktree-management/18): `unknown` kein Branch, den Aufräumen in diesem Lauf
 * stehen ließ, `refused` `branch -d` verweigerte (Git's erste Zeile dazu),
 * `git` Git sagte nichts Lesbares.
 */
export const DELETE_BRANCH_REASONS = ['unknown', 'refused', 'git'] as const
export type DeleteBranchReason = (typeof DELETE_BRANCH_REASONS)[number]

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
 * Ein Maßstab für Zustand und Prüfung (Q39): Ist die Basis des Worktrees der
 * Branch, der im Hauptordner ausgecheckt ist? Nur dann misst `branch -d` am
 * HEAD des Hauptordners dasselbe wie der Zustand an der Basis. Unbekannt
 * (`null`, etwa ein Hauptordner ohne Branch) zählt nie als gleich.
 */
export function baseCheckedOut(base: string | null, mainBranch: string | null): boolean {
  return base !== null && base === mainBranch
}

/**
 * Steht der Hauptordner nicht auf der Basis, sagt die Sicht es mit seinem Branch
 * (`offBase`); derselbe Maßstab wie die Prüfung beim Aufräumen (Q39,
 * worktree-management/18).
 */
export function withOffBase(view: WorktreeView, main: { branch: string | null } | undefined): WorktreeView {
  const mainBranch = main?.branch ?? null
  if (!baseCheckedOut(view.base, mainBranch)) view.offBase = { mainBranch }
  return view
}

/** Was neben dem Zustand über das Angebot entscheidet; die Zahlen aus `WorktreeHolds`. */
export interface OfferFacts {
  baseCheckedOut: boolean
  /** Sessions, die sperren (freie nicht: Die Rückfrage beendet sie, Q38). */
  sessions: number
  /** Offene Terminals im Worktree (worktree-management/22). */
  terminals: number
  /** Ein anderer als Minimap sperrt ihn (`worktree lock`); seine Sperre löst Minimap nie. */
  lockedByOther?: boolean | undefined
}

/** Hält etwas den Worktree, sodass das Angebot nur gesperrt dasteht, mit dem Wort, warum? */
export const offerHeld = ({ sessions, terminals, lockedByOther }: Omit<OfferFacts, 'baseCheckedOut'>): boolean =>
  sessions > 0 || terminals > 0 || lockedByOther === true

/**
 * Wie „Aufräumen“ dasteht (Q4, Q17, Q38, Q39): `offered` als Knopf;
 * `blocked` gesperrt, mit dem Wort, warum; `elsewhere` zusammengeführt, aber
 * die Basis ist nicht im Hauptordner ausgecheckt, statt „Aufräumen“ gibt es
 * „Worktree entfernen …“; `none` nicht zusammengeführt. „Zusammengeführt“
 * heißt schon sauber: Offene Änderungen gehen im Zustand vor (`worktreeState`).
 */
export function cleanUpOffer(
  state: WorktreeState | null | undefined,
  { baseCheckedOut, ...holds }: OfferFacts
): 'offered' | 'blocked' | 'elsewhere' | 'none' {
  if (state?.kind !== 'merged') return 'none'
  if (!baseCheckedOut) return 'elsewhere'
  return offerHeld(holds) ? 'blocked' : 'offered'
}

/** Was der Hauptprozess unmittelbar vor dem ersten Schritt feststellt. */
export interface CleanUpFacts {
  /** Der Zustand, frisch aus Ordner, `git status` und `rev-list --count`. */
  state: WorktreeState | null
  /** Hält ihn etwas, das Minimap nicht beendet (`heldBack`)? */
  running: boolean
  /** Ist die Basis im Hauptordner ausgecheckt (`baseCheckedOut`, Q39)? */
  baseCheckedOut: boolean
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
 * weg. Eine fremde Sperre löst Minimap nie (`locked`). Derselbe Maßstab wie
 * beim Angebot (`base-elsewhere`, Q39): Steht der Hauptordner auf der Basis,
 * misst `branch -d` am selben Branch wie der Zustand; `unmerged` bleibt als
 * Rückhalt, falls Git es anders sieht. Nach einem
 * Squash-Merge (Q37) enthält kein HEAD die Commits des Branches; dann zählt der
 * frische Vergleich der Dateien, und Minimap löscht ihn nur auf dem geprüften
 * Commit (`branchDeletion`).
 */
export function cleanUpRefusal({
  state,
  running,
  locked,
  own,
  mergedIntoMain,
  baseCheckedOut
}: CleanUpFacts): CleanUpReason | undefined {
  if (state?.kind !== 'merged') return 'changed'
  if (!baseCheckedOut) return 'base-elsewhere'
  if (running) return 'running'
  if (locked && !own) return 'locked'
  return state.squash ? undefined : ancestryRefusal(mergedIntoMain)
}

function ancestryRefusal(mergedIntoMain: boolean | undefined): CleanUpReason | undefined {
  if (mergedIntoMain === undefined) return 'git'
  return mergedIntoMain ? undefined : 'unmerged'
}

/**
 * Wie Aufräumen den Branch löscht: `safe` mit `branch -d` (Git löscht nur einen
 * zusammengeführten), `force` ohne diese Prüfung (`update-ref -d` auf dem geprüften Commit) nur, wenn der frische Zustand den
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
function isPruneCandidate({ folder, locked, own }: Pick<PruneInput, 'folder' | 'locked' | 'own'>): boolean {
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
 * Die ignorierten Dateien aus
 * `git ls-files --others --ignored --exclude-standard --directory --no-empty-directory -z` für die Rückfrage: ganz ignorierte Ordner
 * als `name/`. Gelesen wie bei der Vorbereitung (`parseIgnoredEntries`), auch
 * ohne Pfade, die den Ordner verlassen.
 */
export function ignoredFilesOf(output: string): string[] {
  return parseIgnoredEntries(output).map(({ path, folder }) => (folder ? `${path}/` : path))
}
