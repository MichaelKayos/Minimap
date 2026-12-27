/**
 * Was die Ereignisse `git.*` über eine Arbeitskopie wissen (architecture/131): Branch, Commit, Zustand und Stand
 * zum Upstream, je als Wort oder Kennung, nie als Zahl. Alles aus derselben Ausgabe von
 * `git status --porcelain=v2 --branch -z`, die der Wächter des Checkouts ohnehin liest (ADR 0017), und dem Git-Ordner.
 */
import type { CheckoutStatus } from './checkout-status'

/** Der Zustand einer Arbeitskopie als Wort; `operation`: ein Merge, Rebase … läuft ohne offenen Konflikt. */
export const CHECKOUT_STATES = ['clean', 'changes', 'conflict', 'operation'] as const
type CheckoutState = (typeof CHECKOUT_STATES)[number]

/** Der Stand des Branches zum Upstream; `none` ohne Upstream oder wenn Git ihn nicht kennt. */
export const UPSTREAM_STATES = ['none', 'in-sync', 'ahead', 'behind', 'diverged'] as const
type UpstreamState = (typeof UPSTREAM_STATES)[number]

/** Was ein Blick über eine Arbeitskopie fand. Zustand und Upstream fehlen, wo der Wächter sie nicht liest. */
export interface CheckoutFacts {
  /** Die Arbeitskopie: `''` der Hauptordner, sonst der Name des Worktrees unter `.git/worktrees/`. */
  checkout: string
  /** `''` bei losgelöstem HEAD. */
  branch: string
  /** Der volle Commit von HEAD; `null`, solange es keinen gibt (neues Repo). */
  head: string | null
  status?: CheckoutState
  upstream?: UpstreamState
}

const OID = /^# branch\.oid (\S+)$/
const HEAD = /^# branch\.head (.+)$/

/** Branch und Commit aus den Kopfzeilen von `git status --porcelain=v2 --branch -z`; ohne sie nichts. */
export function headOfStatus(output: string): Pick<CheckoutFacts, 'branch' | 'head'> | undefined {
  let oid: string | undefined
  let branch: string | undefined
  for (const record of output.split('\0')) {
    oid ??= OID.exec(record)?.[1]
    branch ??= HEAD.exec(record)?.[1]
  }
  if (oid === undefined || branch === undefined) return undefined
  return { branch: branch === '(detached)' ? '' : branch, head: oid === '(initial)' ? null : oid }
}

/** Ein offener Konflikt zählt vor der laufenden Operation, die ihn hält, und die vor offenen Änderungen. */
export function statusWordOf({ changes, conflicts, operation }: CheckoutStatus): CheckoutState {
  if (conflicts > 0) return 'conflict'
  if (operation !== null) return 'operation'
  return changes > 0 ? 'changes' : 'clean'
}

export function upstreamWordOf({ ahead, behind }: CheckoutStatus): UpstreamState {
  if (ahead === null || behind === null) return 'none'
  if (ahead > 0) return behind > 0 ? 'diverged' : 'ahead'
  return behind > 0 ? 'behind' : 'in-sync'
}

const LINKED = /[\\/]worktrees[\\/]([^\\/]+)[\\/]?$/

/**
 * Die Arbeitskopie zum Git-Ordner: Ein verknüpfter Worktree hat seinen unter `.git/worktrees/<name>`, der Hauptordner
 * `<ordner>/.git`, auch in einem Ordner namens `worktrees`.
 */
export function checkoutIdOf(gitDir: string): string {
  const name = LINKED.exec(gitDir)?.[1]
  return name === undefined || name === '.git' ? '' : name
}
