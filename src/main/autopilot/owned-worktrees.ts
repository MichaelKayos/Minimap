import type { WorktreeView } from '../../shared/git/worktrees'

/** Die Herkunft bleibt auch dann erhalten, wenn der Lauf aus dem Verlauf fällt. */
export function ownedWorktrees(worktrees: readonly WorktreeView[]) {
  return worktrees.filter((tree) => tree.owner.kind === 'ticket' && tree.branch && tree.branch === tree.automaticBranch)
}

/** Nur wenn die Grenze erreichbar ist, lohnt der Vergleich mit HEAD. */
export async function pendingReviews(
  trees: readonly WorktreeView[],
  limit: number,
  merged?: (tip: string) => Promise<boolean>
) {
  const owned = ownedWorktrees(trees).filter((tree) => tree.state?.kind !== 'missing')
  if (!limit || owned.length < limit) return []
  const pending: WorktreeView[] = []
  for (const tree of owned) {
    const done = merged && tree.head ? await merged(tree.head) : tree.state?.kind === 'merged'
    if (!done) pending.push(tree)
  }
  return pending
}
