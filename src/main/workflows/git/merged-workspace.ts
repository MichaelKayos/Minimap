/**
 * Der Worktree eines Laufs, den der Merge eines Pull Requests startete (workflows/77). Der Branch des Pull Requests ist
 * fertig und auf GitHub oft schon gelöscht; der Lauf bekommt darum einen neuen Worktree auf einem neuen Branch vom
 * geholten Zielbranch. Wie der lokale Zielbranch steht, spielt keine Rolle, und Minimap bewegt ihn nicht.
 *
 * Nennt ein Schritt den Branch seines neuen Pull Requests (Bedingung `opened`), entsteht genau dieser, sonst einer mit
 * dem üblichen Namen. Gibt es ihn schon, lokal oder auf `origin`, gehört er jemand anderem oder einem früheren Lauf: Der
 * Schritt hält an und fasst ihn nicht an.
 */
import type { AbsolutePath } from '../../../shared/brands'
import { openedBranch } from '../triggers/facts'
import { localTip, type ReadPullTips } from './pull-tip'
import { entryOf, known, permitted, pullSlot, type Prepared, type PullInput } from './pull-workspace'
import { linkedCheckout, read, refusal, save, type Sources } from './slots'

const missing = { reason: 'worktree-missing' } as const

/** Ob es den Branch hier oder auf `origin` gibt. */
async function taken(parts: Sources, tips: ReadPullTips, root: AbsolutePath, branch: string) {
  if (await localTip(parts.git, root, branch)) return true
  return 'head' in (await tips.remote(root, branch))
}

export async function mergedWorkspace(parts: Sources, tips: ReadPullTips, input: PullInput): Promise<Prepared> {
  const { environment: root, run, pull, signal } = input
  const slots = read(parts.data)
  if (!slots || !pull.mergedInto) return missing
  const refused = await refusal(parts.git, root)
  if (refused) return refused
  const key = pullSlot(parts, root, run.runId, pull)
  const entry = slots[key]
  if (entry) return known(parts, input, entry)
  const linked = await linkedCheckout(parts, root)
  if (linked) return linked
  // Zuerst der Zielbranch: Ist `origin` nicht erreichbar, sagt auch ein fehlender neuer Branch nichts.
  const target = await tips.remote(root, pull.mergedInto)
  if ('reason' in target) return target
  const branch = openedBranch(run.definition, run.checkpoints.at(-1)?.state.values ?? {})
  if (branch && (await taken(parts, tips, root, branch))) return { reason: 'branch-exists' }
  if (!(await permitted(input))) return missing
  const named = branch ? { branch, existing: false } : undefined
  const made = await parts.create(root, target.head, key.slice(0, 10), signal, named)
  const own = made && (await entryOf(parts, root, made.path, made.branch))
  if (!own || !save(parts.data, key, { ...own, made: true }, 'first')) return missing
  parts.adopt?.(root, own.path)
  return { cwd: own.path }
}
