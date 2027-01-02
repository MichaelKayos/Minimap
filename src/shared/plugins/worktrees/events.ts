/**
 * Die Ereignisse der Verwaltung der Worktrees (architecture/127): aus der Liste der Worktrees, die der Wächter des
 * Kerns (`main/git/worktree-watch.ts`) je Umgebung meldet, also auch für Worktrees, die nicht die App anlegte oder
 * entfernte. Mit `coreEvent`, weil `environment` eine Marke braucht. Ein Worktree heißt nach seiner Arbeitskopie
 * (`checkout`, der Name unter `.git/worktrees/`) wie in den Ereignissen `git.*`, nie nach seinem Ordner: Der kann
 * außerhalb der Umgebung liegen. Branch und Kennung haben die Schemas aus `../../git/checkout-ids.ts`.
 */
import { coreEvent, environment, forCallers, inGroup } from '../../contract/events/define'
import { branchName, checkoutId } from '../../git/checkout-ids'

const worktree = { environment, checkout: checkoutId, branch: branchName }
const example = { environment: '/projects/demo', checkout: 'board-2', branch: 'minimap/board-2' }

export const worktreeEvents = inGroup(
  'code',
  forCallers([
    coreEvent(
      'worktrees.added',
      'A linked worktree appeared in the worktree list of an environment, created by the app or anyone else.',
      worktree,
      example
    ),
    coreEvent(
      'worktrees.removed',
      'A linked worktree is gone from the worktree list of an environment.',
      worktree,
      example
    )
  ])
)
