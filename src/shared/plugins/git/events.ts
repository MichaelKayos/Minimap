/**
 * Die Ereignisse der Erweiterung Git (architecture/131, Plan E3): aus ihren Wächtern, also auch, was Agenten,
 * Terminals und andere Programme tun. Je Arbeitskopie (`checkout`): der Hauptordner der Umgebung oder ein verknüpfter
 * Worktree. Die Nutzlast trägt Kennungen und Wörter (`../../git/checkout-ids.ts`), keine Zahl, keinen Pfad außerhalb der Umgebung und kein Feld
 * `run`: Die Wächter wissen nicht, wer schrieb.
 */
import * as v from 'valibot'
import { coreEvent, environment, forCallers, inGroup } from '../../contract/events/define'
import { CHECKOUT_STATES, UPSTREAM_STATES } from '../../git/checkout-facts'
import { branchName, checkoutId, commitHash } from '../../git/checkout-ids'

const where = { environment, checkout: checkoutId }

export const gitEvents = inGroup(
  'code',
  forCallers([
    coreEvent(
      'git.branch-changed',
      'A working copy now has a different branch checked out; an empty name means a detached HEAD.',
      { ...where, from: branchName, to: branchName },
      { environment: '/projects/demo', checkout: '', from: 'main', to: 'feature/login' }
    ),
    coreEvent(
      'git.head-moved',
      'The commit of HEAD moved while the working copy stayed on its branch: commit, reset, merge, rebase or pull.',
      { ...where, from: commitHash, to: commitHash, branch: branchName },
      {
        environment: '/projects/demo',
        checkout: 'board-2',
        from: '3f9a1c0e5b7d2a4f6c8e0b1d3a5f7c9e2b4d6f80',
        to: '8e2b4d6f803f9a1c0e5b7d2a4f6c8e0b1d3a5f7c',
        branch: 'feature/login'
      }
    ),
    coreEvent(
      'git.status-changed',
      'A working copy changed between clean, changes, conflict and a running merge or rebase.',
      { ...where, state: v.picklist(CHECKOUT_STATES) },
      { environment: '/projects/demo', checkout: '', state: 'changes' }
    ),
    coreEvent(
      'git.upstream-changed',
      'The branch of a working copy is now in sync, ahead, behind or diverged against its upstream, or has none.',
      { ...where, state: v.picklist(UPSTREAM_STATES) },
      { environment: '/projects/demo', checkout: '', state: 'ahead' }
    )
  ])
)
