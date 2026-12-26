/**
 * Übergebene Pull Requests für den Autopiloten (remote-control/24): der unteilbare Anspruch auf GitHub, der sichtbare
 * Stand als Label und der Branch im eigenen Worktree. `undefined` heißt überall: keine Antwort, später noch einmal.
 */
import type { AbsolutePath } from '../../shared/brands'

export interface WaitingPull {
  number: number
  branch: string
  head: string
  description: string
}

/** `withdrawn`: zurückgenommen oder nicht mehr erlaubt, der Anspruch ist gelöst. */
type ClaimResult = { value: WaitingPull } | { reason: 'taken' | 'withdrawn' }

/** Was mit einem beanspruchten Pull Request ist. `ended`: geschlossen, gemergt oder ohne Label der Übergabe. */
type HandedState = 'running' | 'question' | 'ended'

/** Der Commit, an dem ein Worktree für einen Branch beginnt. */
interface BranchStart {
  head: string
  existing?: true
  apart?: true
}

export interface HandedPulls {
  /** Entwürfe mit Label, die niemand beansprucht, übergeben von jemandem mit Schreibrecht, nie aus einem Fork. */
  waiting(root: AbsolutePath): Promise<number[] | undefined>
  /** Dieselbe `claim` darf erneut kommen: Gehört der Anspruch ihr schon, gilt er. */
  claim(root: AbsolutePath, number: number, claim: string): Promise<ClaimResult | undefined>
  state(root: AbsolutePath, number: number): Promise<HandedState | undefined>
  /** Zeigt den Stand als Label; `true` erst, wenn GitHub ihn nennt. */
  show(root: AbsolutePath, number: number, state: 'running' | 'question'): Promise<boolean>
  /** Löst den eigenen Anspruch. `finished`: Die Übergabe ist erledigt, ihre Labels gehen mit. */
  release(root: AbsolutePath, number: number, claim: string, finished: boolean): Promise<boolean>
  /** Holt den Branch; `value`: sein Commit. */
  fetch(root: AbsolutePath, branch: string): Promise<string | undefined>
  /**
   * Womit ein neuer Worktree für den Branch beginnt: dem Stand auf dem Git-Server oder, wenn es den Branch hier schon gibt
   * (`existing`), diesem. Er rückt vorher vor, wo das ohne Verlust geht; `apart`: Ihm fehlt etwas vom Server.
   */
  start(root: AbsolutePath, branch: string): Promise<BranchStart | undefined>
  /** Ob alles aus dem Worktree im Branch des Pull Requests auf GitHub liegt. */
  pushed(worktree: AbsolutePath, branch: string): Promise<boolean | undefined>
  /**
   * Bringt den Worktree auf den Stand des Branches, nur vorwärts; Git überschreibt dabei keine offene Änderung. `false`:
   * Beide Seiten haben etwas, das der anderen fehlt.
   */
  advance(worktree: AbsolutePath, branch: string): Promise<boolean | undefined>
}

/** Die Seite von GitHub, je Repository. */
export type HandedPullsRemote = {
  [K in 'waiting' | 'claim' | 'state' | 'show' | 'release']: HandedPulls[K] extends (
    root: AbsolutePath,
    ...rest: infer A
  ) => infer R
    ? (repository: string, ...rest: A) => R
    : never
}
