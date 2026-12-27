/**
 * `worktrees.added` und `worktrees.removed` (architecture/127): Die Erweiterung vergleicht je Umgebung die Liste, die
 * die Wächter des Kerns melden (`viewsOf`, `onViewsChanged` aus der Gruppe `worktrees` des Ports `Git`), mit der vorigen,
 * nach dem Ordner des Worktrees. So melden sie auch Worktrees, die ein Terminal oder ein Agent anlegte.
 *
 * - Ein Worktree heißt nach seiner Arbeitskopie (`checkout`), wie in `git.*`: dem Namen unter `.git/worktrees/`,
 *   gelesen mit `checkout.idOfWorktree` des Ports `Git` beim ersten Blick auf ihn und gemerkt, denn beim Entfernen ist der Ordner
 *   schon weg. Sein Pfad geht nicht hinaus. Lässt sich die Kennung nicht lesen, meldet er nichts und gilt als noch
 *   nicht gesehen.
 * - Die erste Liste einer Umgebung ist der Stand, keine Meldung. Beobachtet kein Fenster mehr (`hasViews` falsch),
 *   vergisst sie ihn: Ohne Wächter weiß niemand, was geschah; der nächste Wächter setzt einen neuen Stand.
 * - Fehlt der Ordner der Umgebung, meldet der Wächter eine leere Liste. Das ist kein Entfernen: Sie vergisst den
 *   Stand, und die erste Liste, wenn er wieder da ist, ist der neue.
 * - Ein Wechsel des Branches im Worktree ist weder `added` noch `removed`; der Branch steht so in der Meldung, wie
 *   die Liste ihn zuletzt nannte, `''` ohne Branch.
 *
 * Die Liste wird beim Melden gelesen, die Kennungen danach: je Umgebung ein Blick nach dem anderen.
 */
import * as v from 'valibot'
import { environment as environmentSchema } from '../../../../shared/contract/events/define'
import { branchName, checkoutId } from '../../../../shared/git/checkout-ids'
import type { worktreesPlugin } from '../../../../shared/plugins/worktrees'
import type { ViewWithChanges } from '../../../../shared/workflow/worktree-tickets'
import type { GitCheckout, GitWorktrees } from '../../../ports/git'
import type { GitFiles } from '../../../ports/git-files'
import type { PluginScope } from '../define'

/** Was die Ereignisse von den Worktrees des Kerns lesen. */
export type WorktreeLists = Pick<GitWorktrees, 'viewsOf' | 'hasViews' | 'onViewsChanged'>

/** Was sie von Git lesen: die Kennung eines Worktrees (Port `Git`), ob der Ordner der Umgebung da ist. */
export interface WorktreeGitFiles {
  files: Pick<GitFiles, 'kind'>
  checkout: Pick<GitCheckout, 'idOfWorktree'>
}

interface Seen {
  checkout: v.InferOutput<typeof checkoutId>
  branch: v.InferOutput<typeof branchName>
}

/** Je Ordner eines Worktrees seine Kennung und sein Branch. */
type Listed = ReadonlyMap<string, Seen>

export function createWorktreeEvents(
  worktrees: WorktreeLists,
  { files, checkout: checkouts }: WorktreeGitFiles,
  scope: PluginScope<typeof worktreesPlugin>
) {
  /** Der zuletzt gesehene Stand je Umgebung. */
  const known = new Map<string, Listed>()
  /** Je Umgebung ein Blick nach dem anderen: Das Lesen der Kennungen ist asynchron. */
  const queues = new Map<string, Promise<void>>()
  let disposed = false
  const idOf = async (environment: string, folder: string) => {
    const read = await checkouts.idOfWorktree(environment, folder)
    return 'value' in read ? read.value : undefined
  }

  async function listOf(environment: string, views: readonly ViewWithChanges[], before: Listed | undefined) {
    const listed = new Map<string, Seen>()
    for (const view of views) {
      const branch = v.safeParse(branchName, view.branch ?? '')
      const seen = before?.get(view.path)
      // Ein Branch, den Git nicht annähme: Der Worktree bleibt, wie er zuletzt war, statt zu verschwinden.
      if (!branch.success && seen) {
        listed.set(view.path, seen)
        continue
      }
      const checkout = v.safeParse(checkoutId, seen?.checkout ?? (await idOf(environment, view.path)))
      // `''` wäre der Hauptordner, kein verknüpfter Worktree; ohne Kennung gilt er als noch nicht gesehen.
      if (branch.success && checkout.success && checkout.output !== '')
        listed.set(view.path, { checkout: checkout.output, branch: branch.output })
    }
    return listed
  }

  async function look(environmentPath: string, views: readonly ViewWithChanges[] | undefined): Promise<void> {
    const environment = v.safeParse(environmentSchema, environmentPath)
    if (!views || !environment.success) return void known.delete(environmentPath)
    const before = known.get(environmentPath)
    const now = await listOf(environmentPath, views, before)
    if (disposed) return
    if (now.size === 0 && (await files.kind(environmentPath)) !== 'directory') return void known.delete(environmentPath)
    known.set(environmentPath, now)
    if (!before) return
    const at = environment.output
    for (const [path, seen] of now)
      if (!before.has(path)) scope.publish('worktrees.added', { environment: at, ...seen })
    for (const [path, seen] of before)
      if (!now.has(path)) scope.publish('worktrees.removed', { environment: at, ...seen })
  }

  function changed(environmentPath: string): void {
    if (disposed) return
    // Die Liste von jetzt; was danach kommt, ist der nächste Blick.
    const views = worktrees.hasViews(environmentPath) ? worktrees.viewsOf(environmentPath) : undefined
    const next = (queues.get(environmentPath) ?? Promise.resolve())
      .then(() => look(environmentPath, views))
      .catch(() => undefined)
    queues.set(environmentPath, next)
    void next.finally(() => {
      if (queues.get(environmentPath) === next) queues.delete(environmentPath)
    })
  }

  scope.own(worktrees.onViewsChanged(changed))
  scope.own({
    dispose() {
      disposed = true
    }
  })
  return {
    /**
     * Ein Ordner ist offen (`environmentOpened`, beim Einschalten für jeden schon offenen): Melden seine Wächter
     * schon, gilt ihre Liste als Stand. Sonst ginge nach dem Einschalten die erste Änderung als Stand verloren.
     */
    seed(environmentPath: string): void {
      if (!known.has(environmentPath) && !queues.has(environmentPath) && worktrees.hasViews(environmentPath))
        changed(environmentPath)
    }
  }
}
