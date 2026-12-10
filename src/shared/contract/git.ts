/** Vertrag für den Bereich Git. */
import * as v from 'valibot'
import { CHECKOUT_OPERATIONS, type CheckoutStatus } from '../git/checkout-status'
import { WORKTREE_SUPPORT, type WorktreeView } from '../git/worktrees'
import { event, message, none, request, schemaOf } from './define'

const count = v.pipe(v.number(), v.integer(), v.minValue(0))

const checkout = schemaOf<CheckoutStatus>()(
  v.object({
    changes: count,
    conflicts: count,
    ahead: v.nullable(count),
    behind: v.nullable(count),
    operation: v.nullable(v.picklist(CHECKOUT_OPERATIONS))
  })
)

/** Der Besitzer eines Worktrees; auch das Gedächtnis im Benutzerdatenordner liest ihn so. */
export const worktreeOwner = v.variant('kind', [
  v.object({ kind: v.literal('ticket'), feature: v.string(), number: v.string() }),
  v.object({ kind: v.literal('feature'), feature: v.string() }),
  v.object({ kind: v.literal('none') })
])

const worktrees = schemaOf<WorktreeView[]>()(
  v.array(
    v.object({
      path: v.string(),
      branch: v.nullable(v.string()),
      base: v.nullable(v.string()),
      owner: worktreeOwner,
      state: v.nullable(
        v.variant('kind', [
          v.object({ kind: v.literal('clean') }),
          v.object({ kind: v.literal('dirty') }),
          v.object({ kind: v.literal('ahead'), commits: count }),
          v.object({ kind: v.literal('merged') }),
          v.object({ kind: v.literal('missing') })
        ])
      ),
      since: v.pipe(v.number(), v.minValue(0))
    })
  )
)

export const git = {
  /**
   * Ab jetzt meldet `branch` den Git-Branch der Umgebung dieses Fensters, sofort
   * und danach bei jeder Änderung. Dort vorher anmelden.
   */
  watchBranch: message('git.watch-branch', { in: none, reads: true }),
  /** Der Branch, oder nichts, wenn die Umgebung zu keinem Repo gehört. */
  branch: event('git.branch', v.nullable(v.string())),
  /**
   * Ab jetzt meldet `checkout` den Zustand des Checkouts dieses Fensters (ADR 0017),
   * sofort und danach bei jeder Änderung. Dort vorher anmelden.
   */
  watchCheckout: message('git.watch-checkout', { in: none, reads: true }),
  /** Der Zustand, oder nichts: kein Repo, kein nutzbares Git oder ein Fehler des Aufrufs. */
  checkout: event('git.checkout', v.nullable(checkout)),
  /**
   * Ab jetzt meldet `worktrees` die Worktrees der Umgebung dieses Fensters
   * (worktree-management/08), sofort und danach bei jeder Änderung. Dort vorher anmelden.
   */
  watchWorktrees: message('git.watch-worktrees', { in: none, reads: true }),
  /** Die Worktrees; leer ohne nutzbares Git und wenn die Umgebung nicht der Hauptordner eines Repos ist. */
  worktrees: event('git.worktrees', worktrees),
  /**
   * Wie Worktrees in der Umgebung gehen (worktree-management/09), vor jeder
   * Liste von `worktrees`: `none` heißt „Kein Git“ statt einer leeren Liste.
   */
  worktreeSupport: event('git.worktree-support', v.picklist(WORKTREE_SUPPORT)),
  /**
   * „Im Explorer öffnen“ (worktree-management/09): öffnet den Hauptordner oder
   * einen Worktree der Umgebung dieses Fensters im Dateimanager des Systems.
   * `unknown`: weder der Hauptordner noch ein Worktree, den das Fenster gerade
   * beobachtet; `failed`: Das System öffnete ihn nicht.
   */
  openFolder: request('git.open-folder', {
    in: v.object({ path: v.pipe(v.string(), v.minLength(1)) }),
    out: v.variant('ok', [
      v.object({ ok: v.literal(true) }),
      v.object({ ok: v.literal(false), reason: v.picklist(['unknown', 'failed']) })
    ])
  })
}
