/**
 * Der Worktree eines Pull Requests für einen Lauf, den dessen Ereignis startete (workflows/74). Es gibt ihn je Branch
 * einmal: Minimap nimmt den vorhandenen oder legt ihn an, wie jeden anderen. Was darin schon vor dem ersten Schritt des
 * Laufs geändert war, gehört jemand anderem, und der Schritt hält vor dem Senden an. Davor holt Minimap den Branch
 * (`pull-tip.ts`) und spult ihn vor, wenn er zurückliegt, nie in einem Worktree des Nutzers (ADR 0029). Danach merkt sich
 * der Lauf den Ordner; was seine eigene Session dort liegen lässt, hält weder den nächsten Schritt noch das Fortsetzen auf.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { uncommittedOf } from '../../../shared/git/worktree-details'
import { parseWorktreeList } from '../../../shared/git/worktree-output'
import type { PullOrigin } from '../../../shared/workflows/pull-origin'
import { checkout, type Checkout } from '../../ports/workflow-profile'
import type { PrepareWorkspace } from '../executor'
import { localTip, type PullTip, type ReadPullTips } from './pull-tip'
import { linkedCheckout, output, read, refusal, save, text, verified, type Sources } from './slots'

export type PullInput = Parameters<PrepareWorkspace>[0] & { pull: PullOrigin }
type Input = PullInput
export type Prepared = Awaited<ReturnType<PrepareWorkspace>>
type Slots = NonNullable<ReturnType<typeof read>>

const missing = { reason: 'worktree-missing' } as const
const behind = { reason: 'branch-behind' } as const

/** Unter diesem Schlüssel steht der übernommene Ordner des Laufs, auch für die Läufe, die er aufruft. */
export function pullSlot({ hash }: Pick<Sources, 'hash'>, root: AbsolutePath, runId: string, pull: PullOrigin) {
  return hash(JSON.stringify([root, pull.owner ?? runId, 'pull', pull.number]))
}

export async function permitted({ signal, stillAllowed }: Input) {
  return !signal?.aborted && (!stillAllowed || (await stillAllowed()))
}

/** Wo der Branch ausgecheckt ist; `undefined` ohne lesbare Liste, `null`, wenn nirgends. */
async function treeOf(parts: Sources, root: AbsolutePath, branch: string) {
  const listed = text(await parts.git.listWorktrees(root))
  const rows = listed ? parseWorktreeList(listed) : undefined
  if (!rows) return undefined
  const at = rows.findIndex((entry) => entry.branch === branch)
  const entry = rows[at]
  // Git nennt den Haupt-Checkout immer zuerst.
  return entry ? { path: entry.path, main: at === 0, usable: !entry.prunable && !entry.bare } : null
}

/** Ohne geänderte und ohne neue Dateien; was sich nicht lesen lässt, gilt nicht als sauber. */
async function clean(parts: Sources, folder: string) {
  const status = output(await parts.git.status(folder))
  return status !== undefined && uncommittedOf(status)?.files.length === 0
}

export async function entryOf(parts: Sources, root: AbsolutePath, path: string, branch: string) {
  const parsed = v.safeParse(checkout, { path: await parts.real(path), branch })
  return parsed.success && (await verified(parts, root, parsed.output)) ? parsed.output : undefined
}

async function make(parts: Sources, input: Input, key: string, head: string): Promise<Checkout | undefined> {
  const { environment: root, signal, pull } = input
  const local = await localTip(parts.git, root, pull.branch)
  if (!(await permitted(input))) return undefined
  const wanted = { branch: pull.branch, existing: !!local }
  const made = await parts.create(root, local ?? head, key.slice(0, 10), signal, wanted)
  const entry = made && (await entryOf(parts, root, made.path, pull.branch))
  return entry && { ...entry, made: true }
}

/** Hat Minimap diesen Worktree für seine Läufe angelegt? Ein nur übernommener gehört weiter dem Nutzer. */
function madeForRun(slots: Slots, { path, branch }: Checkout) {
  return Object.values(slots).some((slot) => slot?.made && slot.path === path && slot.branch === branch)
}

/** Spult den zurückliegenden Branch vor; `undefined`, wenn er danach auf dem geholten Stand ist. */
async function forward(parts: Sources, input: Input, tree: Checkout | undefined, own: boolean, head: string) {
  const { environment: root, pull, run } = input
  if (!(await permitted(input))) return missing
  if (!tree) return 'value' in (await parts.git.advanceBranch(root, pull.branch)) ? undefined : behind
  if (!own) return behind
  const hold = await parts.occupy(root, tree.path, run.runId)
  if ('reason' in hold) return hold
  try {
    // Seit dem Lesen kann jemand den Ordner geändert oder den Branch gewechselt haben.
    if (text(await parts.git.currentBranch(tree.path)) !== pull.branch) return missing
    if (!(await clean(parts, tree.path))) return { reason: 'worktree-changed' } as const
    const done = await parts.git.fastForward(tree.path, head)
    // Der Vorfahr steht fest; im Weg ist dann nur etwas im Ordner, etwa eine ignorierte Datei.
    return 'value' in done ? undefined : ({ reason: 'worktree-changed' } as const)
  } finally {
    hold.dispose()
  }
}

/** Der vorhandene Worktree des Branches, `null` ohne einen, oder warum der Lauf ihn nicht nimmt. */
async function existing(parts: Sources, root: AbsolutePath, branch: string) {
  const found = await treeOf(parts, root, branch)
  if (found === undefined) return missing
  if (!found) return null
  if (found.main) return { reason: 'branch-in-main' } as const
  if (!found.usable) return missing
  const refused = await refusal(parts.git, found.path)
  if (refused) return refused
  if (!(await clean(parts, found.path))) return { reason: 'worktree-changed' } as const
  return (await entryOf(parts, root, found.path, branch)) ?? missing
}

/** Der gemerkte Ordner des Laufs, auch mit Änderungen: Sie sind seine eigenen. */
export async function known(parts: Sources, input: Input, entry: Checkout): Promise<Prepared> {
  const { environment: root, command, pull } = input
  // Nach einem Merge ist es der eigene neue Branch, sonst der des Pull Requests.
  const own = !!pull.mergedInto || entry.branch === pull.branch
  const valid = own && (await verified(parts, root, entry))
  // Beim Fortsetzen ist der Auftrag schon draußen: ungewiss, nicht wiederholbar.
  if (!valid) return command.kind === 'resume' ? { reason: 'changed' } : missing
  parts.adopt?.(root, entry.path)
  return { cwd: entry.path }
}

/** Nimmt oder legt den Worktree auf dem geholten Stand an, oder nennt, warum es nicht geht. */
async function take(parts: Sources, input: Input, slots: Slots, key: string, tip: PullTip) {
  const { environment: root, pull } = input
  const found = await existing(parts, root, pull.branch)
  if (found && 'reason' in found) return found
  const linked = found ? undefined : await linkedCheckout(parts, root)
  if (linked) return linked
  const made = !!found && madeForRun(slots, found)
  if (tip.behind) {
    const own = made || (!!found && parts.automatic(root, found))
    const held = await forward(parts, input, found ?? undefined, own, tip.head)
    if (held) return held
  }
  if (found) return { ...found, ...(made && { made }) }
  return (await make(parts, input, key, tip.head)) ?? missing
}

/** Der Worktree für einen Schritt des Laufs oder warum er anhält; in einem fremden Stand ändert sich nichts. */
export async function pullWorkspace(parts: Sources, tips: ReadPullTips, input: Input): Promise<Prepared> {
  const { environment: root, run, pull } = input
  const slots = read(parts.data)
  if (!slots) return missing
  const refused = await refusal(parts.git, root)
  if (refused) return refused
  const key = pullSlot(parts, root, run.runId, pull)
  const entry = slots[key]
  if (entry) return known(parts, input, entry)
  const tip = await tips.compared(root, pull.branch)
  if ('reason' in tip) return tip
  const taken = await take(parts, input, slots, key, tip)
  if ('reason' in taken) return taken
  if (!save(parts.data, key, taken, 'first')) return missing
  parts.adopt?.(root, taken.path)
  return { cwd: taken.path }
}
