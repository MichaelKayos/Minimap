/**
 * Neue Worktrees für Starts vom Handy (remote-control/10), ohne Dialog. Befehle der Vorbereitung laufen nur mit einer
 * Zustimmung, die es schon gibt; vom Handy lässt sich keine erteilen. Einen Worktree, dessen Vorbereitung nicht fertig
 * wurde, nimmt der nächste Start weiter, solange ihn niemand anfasste.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { NativeIdea } from '../../shared/sessions/native-idea'
import type { GitWorktrees, PrepareAgain, WorktreeActivity } from '../ports/git-worktrees'
import { provisionShown, type ChatWorktreeParts } from '../sessions'
import type { ChatWorktrees, NewChatWorktree, PullBranch } from './sources'

/** Womit ein Start prüft, ob die Zustimmung fehlt, und einen früheren Worktree weiter vorbereitet. */
interface SetupParts extends Pick<GitWorktrees, 'needsApproval' | 'details'> {
  prepareAgain: PrepareAgain
  activity: WorktreeActivity
}

interface Kept {
  path: string
  branch: string
  /** Der Commit, auf dem er entstand. */
  head: string
}

type Unprovisioned = Extract<Awaited<ReturnType<typeof provisionShown>>, { ok: false }>

export function chatWorktrees(
  parts: ChatWorktreeParts,
  { needsApproval, details, prepareAgain, activity }: SetupParts
): ChatWorktrees {
  /**
   * Je Projekt, bei Ideen je Bereich, bei Pull Requests je Branch, der Worktree, dessen Vorbereitung nicht fertig wurde: Der nächste Start nimmt
   * ihn, statt noch einen anzulegen.
   */
  const unfinished = new Map<string, Kept>()
  const slot = (root: AbsolutePath, idea?: NativeIdea, pull?: PullBranch): string =>
    JSON.stringify([root, idea?.area, pull?.branch])
  async function keep(root: AbsolutePath, key: string, path: string, branch: string): Promise<void> {
    const state = await details(root, path)
    if (state.ok && state.head) unfinished.set(key, { path, branch, head: state.head })
  }
  /** Ob er noch besteht, unverändert ist und niemand darin arbeitet. Den Branch prüft `prepareAgain`. */
  async function untouched(root: AbsolutePath, { path, head }: Kept): Promise<boolean> {
    const state = await details(root, path)
    if (!state.ok || state.head !== head || state.uncommitted?.length !== 0) return false
    return !(await prepareAgain.held(root, path, activity))
  }
  /** Nimmt den Worktree heraus, damit ihn kein zweiter Start zugleich bekommt. `undefined`: Er taugt nicht mehr. */
  async function resumed(
    root: AbsolutePath,
    key: string,
    allowed: (folder: string) => boolean
  ): Promise<NewChatWorktree | undefined> {
    const kept = unfinished.get(key)
    if (!kept) return
    unfinished.delete(key)
    if (!(await untouched(root, kept))) return
    const { path, branch } = kept
    const permitted = (folder: string) => folder === path && allowed(folder)
    const answer = await prepareAgain.run(root, path, activity, { branch, permitted, phase: () => {} })
    if (answer.ok || answer.reason === 'prepared') return { path, branch }
    if (answer.reason === 'missing' || answer.reason === 'unknown' || answer.reason === 'held') return
    unfinished.set(key, kept)
    return { reason: answer.reason === 'approval' ? 'setup' : 'worktree', branch }
  }
  async function shown(root: AbsolutePath, idea?: NativeIdea) {
    const subject = idea ? { feature: idea.area, fromMain: true } : {}
    const { unavailable, base, names, short, dirty } = await parts.worktrees.form(root, subject)
    return unavailable || base === undefined || !names ? undefined : { base, names, short, dirty }
  }
  type Form = NonNullable<Awaited<ReturnType<typeof shown>>>
  /** Was entsteht: ein Worktree vom Stand des Hauptordners, für eine Idee oder im Branch eines Pull Requests. */
  function orderOf({ base, names, short }: Form, idea?: NativeIdea, pull?: PullBranch) {
    return {
      worktree: {
        kind: 'new' as const,
        short,
        base: pull?.head ?? base,
        expected: { branch: names.branch, path: names.path },
        ...(idea && { feature: idea.area })
      },
      ...(idea && { fromMain: true }),
      ...(pull && { pullRequestBranch: pull.branch, existingBranch: !!pull.existing })
    }
  }
  /** Warum er nicht fertig wurde; mit Branch, wenn etwas davon liegen blieb. */
  function refusalOf(result: Unprovisioned, branch: string): NewChatWorktree {
    const left = 'worktree' in result || 'incomplete' in result
    return { reason: 'setup' in result ? 'setup' : 'worktree', ...(left && { branch }) }
  }
  return {
    available: async (root) => !!(await shown(root)),
    async create(root, { providerId, page, current, idea, pull }) {
      const key = slot(root, idea, pull)
      const allowed = (folder: string) => current() && !!parts.chatAllowed?.(root, folder, providerId)
      const earlier = await resumed(root, key, allowed)
      if (earlier) return earlier
      const form = await shown(root, idea)
      if (!form) return { reason: 'worktree' }
      const { path } = form.names
      const branch = pull?.branch ?? form.names.branch
      const permitted = (folder: string) => folder === path && allowed(folder)
      if (!permitted(path)) return { reason: 'worktree' }
      // Der neue Worktree beginnt beim Stand des Hauptordners; ohne offene Änderungen nennt er dieselben Befehle.
      if (!form.dirty && (await needsApproval(root))) return { reason: 'setup' }
      const result = await provisionShown(parts, root, {
        ...orderOf(form, idea, pull),
        page,
        signal: new AbortController().signal,
        permitted
      })
      if (result.ok) return { path: result.path, branch }
      if ('worktree' in result && result.worktree) await keep(root, key, result.worktree, branch)
      return refusalOf(result, branch)
    }
  }
}
