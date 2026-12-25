/**
 * Der aktuelle Stand des Branches eines Pull Requests, bevor ein Lauf ihn übernimmt (workflows/74, ADR 0029): Minimap
 * holt genau diesen Branch von `origin` und vergleicht ihn mit dem lokalen. Nach einem Merge zählt nur der geholte
 * Zielbranch, gleich wie der lokale steht (workflows/77). Hier ändert sich nur `origin/<branch>`.
 */
import type { AbsolutePath } from '../../../shared/brands'
import type { GitWorkflow } from '../../ports/git'
import { text } from './slots'

const HASH = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/
const hashOf = (value: string | undefined) => (value && HASH.test(value) ? value : undefined)

/** Der geholte Kopf und der lokale Branch dazu; `behind`: Der lokale ist ein Vorfahr des geholten. */
export interface PullTip {
  head: string
  local?: string | undefined
  behind: boolean
}
type Missed = { reason: 'fetch-failed' | 'branch-diverged' | 'worktree-missing' }
export interface ReadPullTips {
  /** Der geholte Branch, verglichen mit dem lokalen. */
  compared(root: AbsolutePath, branch: string): Promise<PullTip | Missed>
  /** Nur der geholte Kopf. */
  remote(root: AbsolutePath, branch: string): Promise<{ head: string } | Missed>
}

export async function localTip(git: Pick<GitWorkflow, 'tip'>, root: AbsolutePath, branch: string) {
  return hashOf(text(await git.tip(root, branch)))
}

async function compare(git: GitWorkflow, root: AbsolutePath, branch: string, head: string): Promise<PullTip | Missed> {
  const local = await localTip(git, root, branch)
  if (!local) return { head, behind: false }
  const ahead = await git.isMerged(root, head, local)
  if ('value' in ahead && ahead.value) return { head, local, behind: false }
  const behind = await git.isMerged(root, local, head)
  if ('reason' in ahead || 'reason' in behind) return { reason: 'worktree-missing' }
  return behind.value ? { head, local, behind: true } : { reason: 'branch-diverged' }
}

/** Gleichzeitige Schritte zum selben Branch teilen ein Holen: Zwei zugleich stritten um dieselbe Referenz. */
export function pullTips(parts: { readonly git: GitWorkflow }): ReadPullTips {
  const running = new Map<string, ReturnType<GitWorkflow['fetchBranch']>>()
  const remote: ReadPullTips['remote'] = async (root, branch) => {
    const key = JSON.stringify([root, branch])
    const shared = running.get(key) ?? parts.git.fetchBranch(root, branch).finally(() => running.delete(key))
    running.set(key, shared)
    if (!('value' in (await shared))) return { reason: 'fetch-failed' }
    const head = hashOf(text(await parts.git.remoteTip(root, branch)))
    return head ? { head } : { reason: 'worktree-missing' }
  }
  return {
    remote,
    async compared(root, branch) {
      const tip = await remote(root, branch)
      return 'reason' in tip ? tip : compare(parts.git, root, branch, tip.head)
    }
  }
}
