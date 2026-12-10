/** Vertrag für den Bereich Git. */
import * as v from 'valibot'
import { CHECKOUT_OPERATIONS, type CheckoutStatus } from '../git/checkout-status'
import { CLEAN_UP_REASONS, REMOVE_ENTRIES_REASONS } from '../git/worktree-cleanup'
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
      since: v.pipe(v.number(), v.minValue(0)),
      lockedByOther: v.exactOptional(v.literal(true))
    })
  )
)

/** Ein Worktree der Umgebung, wie `worktrees` ihn nennt. */
const worktreePath = v.object({ path: v.pipe(v.string(), v.minLength(1), v.maxLength(4096)) })
const branchName = v.nullable(v.string())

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
  }),
  /**
   * Was die Rückfrage beim Aufräumen nennt (worktree-management/11, Q25):
   * Ordner, Branch und die ignorierten Dateien im Worktree, die verloren gehen.
   * `unknown`: kein Worktree der Umgebung dieses Fensters; `git`: Git sagte nichts Lesbares.
   */
  cleanUpPreview: request('git.clean-up-preview', {
    in: worktreePath,
    out: v.variant('ok', [
      v.object({ ok: v.literal(true), path: v.string(), branch: branchName, ignored: v.array(v.string()) }),
      v.object({ ok: v.literal(false), reason: v.picklist(['unknown', 'git']) })
    ]),
    reads: true
  }),
  /**
   * „Aufräumen“ nach der Rückfrage (Q17, Q25): Sperre lösen, `worktree remove`
   * ohne `--force`, `branch -d`. Die Gründe: `CLEAN_UP_REASONS`.
   */
  cleanUp: request('git.clean-up', {
    in: worktreePath,
    out: v.variant('ok', [
      v.object({ ok: v.literal(true) }),
      v.object({ ok: v.literal(false), reason: v.picklist(CLEAN_UP_REASONS) })
    ])
  }),
  /** Was die Rückfrage bei „Eintrag entfernen …“ nennt (Q30): alle Einträge, die verschwinden, und ihre Branches. */
  removeEntriesPreview: request('git.remove-entries-preview', {
    in: none,
    out: v.variant('ok', [
      v.object({ ok: v.literal(true), entries: v.array(v.object({ path: v.string(), branch: branchName })) }),
      v.object({ ok: v.literal(false), reason: v.picklist(REMOVE_ENTRIES_REASONS) })
    ]),
    reads: true
  }),
  /**
   * „Eintrag entfernen …“ nach der Rückfrage (Q30): die eigenen Sperren lösen,
   * `worktree prune`, nur wenn es genau die bestätigten Einträge sind. Branches bleiben.
   */
  removeEntries: request('git.remove-entries', {
    in: v.object({
      paths: v.pipe(v.array(v.pipe(v.string(), v.minLength(1), v.maxLength(4096))), v.minLength(1), v.maxLength(1000))
    }),
    out: v.variant('ok', [
      v.object({ ok: v.literal(true) }),
      v.object({ ok: v.literal(false), reason: v.picklist(REMOVE_ENTRIES_REASONS) })
    ])
  })
}
