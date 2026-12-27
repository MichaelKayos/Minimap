/** Vertrag für den Bereich Git. */
import * as v from 'valibot'
import { REVIEW_REASONS, type ReviewDiffRequest } from '../git/review-diff'
import { fileReview, patchStamp, reviewScope } from '../git/file-review'
import type { DiffView } from '../git/diff-lines'
import { markdownPath } from '../markdown-draft'
import { markdownHead } from '../git/markdown-object'
import { CHECKOUT_OPERATIONS, type CheckoutStatus } from '../git/checkout-status'
import { DISCARD_INCOMPLETE_REASONS } from '../git/incomplete-worktree'
import { WORKTREE_SUPPORT, type WorktreeView } from '../git/worktrees'
import {
  FILE_CHANGES,
  STAGINGS,
  UNCOMMITTED_CHANGES,
  WORKTREE_DETAILS_REASONS,
  type WorktreeDetails
} from '../git/worktree-details'
import { LOOK_SOURCES, WORKTREE_DIFF_REASONS, type WorktreeDiff, type WorktreeDiffTarget } from '../git/worktree-diff'
import { PREPARE_AGAIN_REASONS, type PrepareAgainAnswer } from '../git/worktree-preparation'
import { filledEntry, filledPath, fullHash, paneId, requestId } from './values'
import { event, message, none, nothing, request, schemaOf } from './define'

export const count = v.pipe(v.number(), v.integer(), v.minValue(0))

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
          v.object({ kind: v.literal('dirty'), commits: v.exactOptional(count) }),
          v.object({ kind: v.literal('ahead'), commits: count }),
          v.object({ kind: v.literal('merged'), squash: v.exactOptional(v.literal(true)) }),
          v.object({ kind: v.literal('missing') })
        ])
      ),
      since: v.pipe(v.number(), v.minValue(0)),
      automaticBranch: v.exactOptional(v.string()),
      lockedByOther: v.exactOptional(v.literal(true)),
      behind: v.exactOptional(count),
      head: v.exactOptional(v.string()),
      offBase: v.exactOptional(v.object({ mainBranch: v.nullable(v.string()) })),
      unprepared: v.exactOptional(v.literal(true))
    })
  )
)

const lines = v.nullable(count)
/** Pfad und, bei Umbenennung und Kopie, der alte Pfad einer Datei in der Ansicht eines Worktrees. */
const filePaths = { path: v.string(), from: v.nullable(v.string()) }

export const committedFiles = v.array(
  v.object({
    ...filePaths,
    change: v.picklist(FILE_CHANGES),
    added: lines,
    deleted: lines
  })
)

/**
 * Was die Ansicht eines Worktrees zeigt (worktree-management/16). Die Anfrage gehört der Erweiterung Worktrees
 * (`contract/worktrees.ts`); die Prüfung im Workflow liest dieselbe Form, darum steht sie hier im Kern.
 */
export const details = schemaOf<WorktreeDetails>()(
  v.object({
    head: v.optional(v.nullable(v.string())),
    ahead: v.nullable(count),
    commits: v.nullable(
      v.array(
        v.object({ hash: v.string(), author: v.string(), time: v.pipe(v.number(), v.minValue(0)), subject: v.string() })
      )
    ),
    files: v.nullable(committedFiles),
    fileCount: count,
    uncommitted: v.nullable(
      v.array(
        v.object({
          ...filePaths,
          change: v.picklist(UNCOMMITTED_CHANGES),
          staging: v.picklist(STAGINGS)
        })
      )
    )
  })
)

/** Welcher Diff: eine Datei aus einer Liste der Ansicht (worktree-management/30). */
export const worktreeDiffTarget = schemaOf<WorktreeDiffTarget>()(
  v.object({
    worktree: v.nullable(filledPath),
    comparison: v.variant('kind', [
      v.object({ kind: v.literal('branch') }),
      v.object({ kind: v.literal('uncommitted') }),
      v.object({ kind: v.literal('commit'), hash: fullHash })
    ]),
    path: filledPath
  })
)

const diff = schemaOf<WorktreeDiff>()(
  v.object({
    patch: v.string(),
    truncated: v.boolean(),
    change: v.picklist(UNCOMMITTED_CHANGES),
    from: filePaths.from,
    lines: v.nullable(v.object({ added: lines, deleted: lines })),
    range: v.nullable(v.object({ base: v.string(), tip: v.string() }))
  })
)

/** Ob das System einen Ordner oder eine Datei öffnete: `unknown` nicht erlaubt, `failed` Das System öffnete nicht. */
export const opened = v.variant('ok', [
  v.object({ ok: v.literal(true) }),
  v.object({ ok: v.literal(false), reason: v.picklist(['unknown', 'failed']) })
])

/** Ein Worktree der Umgebung, wie `worktrees` ihn nennt. */
export const worktreePath = v.object({ path: v.pipe(v.string(), v.minLength(1), v.maxLength(4096)) })
/** Git's erste Zeile, wenn es `worktree remove` verweigerte (worktree-management/17); nur zum Zeigen. */
export const gitMessage = v.exactOptional(v.string())

/** Wie „Vorbereiten“ endet (worktree-management/20): `PrepareAgainAnswer`. */
const prepareAgainAnswer = schemaOf<PrepareAgainAnswer>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true) }),
    v.variant('reason', [
      v.object({ ok: v.literal(false), reason: v.picklist(PREPARE_AGAIN_REASONS) }),
      v.object({
        ok: v.literal(false),
        reason: v.literal('approval'),
        commands: v.array(v.string()),
        origins: v.optional(v.array(v.object({ file: v.string(), command: v.optional(v.string()) })))
      }),
      v.object({ ok: v.literal(false), reason: v.literal('copy'), files: v.optional(v.array(v.string())) }),
      v.object({
        ok: v.literal(false),
        reason: v.literal('setup'),
        command: v.string(),
        exitCode: v.optional(v.number()),
        stopped: v.optional(v.picklist(['missing', 'timeout', 'cancelled', 'failed']))
      })
    ])
  ])
)

/** Die Zeilen eines Diffs; auch der Diff vor dem Schreiben einer Projektdatei (mcp-server/08). */
export const diffView = schemaOf<DiffView>()(
  v.object({
    binary: v.boolean(),
    hunks: v.array(
      v.object({
        header: v.string(),
        lines: v.array(
          v.object({
            kind: v.picklist(['added', 'removed', 'context']),
            old: lines,
            new: lines,
            text: v.string()
          })
        )
      })
    )
  })
)

export const reviewView = schemaOf<DiffView & { stamp?: string }>()(
  v.object({ stamp: v.exactOptional(patchStamp), ...diffView.entries })
)

const reviewRequest = schemaOf<ReviewDiffRequest>()(
  v.object({ path: worktreePath.entries.path, file: filledPath, source: v.picklist(['committed', 'open']) })
)
export const git = {
  fileReview: request('git.file-review', {
    in: reviewScope,
    out: v.union([v.nullable(fileReview), v.object({ reason: v.literal('unavailable') })]),
    reads: true
  }),
  saveFileReview: request('git.save-file-review', {
    in: v.object({ ...reviewScope.entries, state: fileReview }),
    out: v.boolean()
  }),
  worktreeText: request('git.worktree-text', {
    in: reviewRequest,
    out: v.union([v.object({ text: v.string() }), v.object({ reason: v.picklist(REVIEW_REASONS) })]),
    reads: true
  }),
  reviewDiff: request('git.review-diff', {
    in: reviewRequest,
    out: v.union([reviewView, v.object({ reason: v.picklist(REVIEW_REASONS) })]),
    reads: true
  }),
  /**
   * Was die Ansicht eines Worktrees zeigt (worktree-management/16): Commits des
   * Branches seit der Abzweigung, ihre Zahl, committete und offene Dateien.
   * `path: null` ist der Hauptordner, dort nur die offenen Dateien. `unknown`:
   * kein Worktree der Umgebung dieses Fensters; `git`: Git sagte nichts Lesbares.
   * Ein einzelner Teil, den Git nicht lesbar nennt, ist `null`. Im Kern, nicht in der Erweiterung Worktrees: Auch
   * die Prüfung eines Tickets liest sie (Ticket-Änderungen, Prüfansicht).
   */
  worktreeDetails: request('git.worktree-details', {
    in: v.object({ path: v.nullable(worktreePath.entries.path) }),
    out: v.variant('ok', [
      v.object({ ok: v.literal(true), ...details.entries }),
      v.object({ ok: v.literal(false), reason: v.picklist(WORKTREE_DETAILS_REASONS) })
    ]),
    reads: true
  }),
  markdownHead: request('git.markdown-head', { in: markdownPath, out: markdownHead, reads: true }),
  /**
   * Ab jetzt meldet `branch` den Git-Branch der Umgebung dieses Fensters, sofort
   * und danach bei jeder Änderung. Dort vorher anmelden.
   */
  watchBranch: message('git.watch-branch', { in: none, reads: true }),
  /** Der Branch, oder nichts, wenn die Umgebung zu keinem Repo gehört. */
  branch: event('git.branch', v.nullable(v.string()), { role: 'state' }),
  /**
   * Ab jetzt meldet `checkout` den Zustand des Checkouts dieses Fensters (ADR 0017),
   * sofort und danach bei jeder Änderung. Dort vorher anmelden.
   */
  watchCheckout: message('git.watch-checkout', { in: none, reads: true }),
  /** Der Zustand, oder nichts: kein Repo, kein nutzbares Git oder ein Fehler des Aufrufs. */
  checkout: event('git.checkout', v.nullable(checkout), { role: 'state' }),
  /**
   * Ein Beobachter sah nach, und nichts war anders (worktree-management/30), welcher:
   * der von `worktrees` oder der von `checkout`. Kommt nur nach `worktreeDiff` einer
   * offenen Änderung, je Anfrage höchstens einmal: Ihr Inhalt steht in keiner Meldung.
   */
  looked: event('git.looked', v.picklist(LOOK_SOURCES), { role: 'command' }),
  /**
   * Ab jetzt meldet `worktrees` die Worktrees der Umgebung dieses Fensters
   * (worktree-management/08), sofort und danach bei jeder Änderung. Dort vorher anmelden.
   */
  watchWorktrees: message('git.watch-worktrees', { in: none, reads: true }),
  /** Die Worktrees; leer ohne nutzbares Git und wenn die Umgebung nicht der Hauptordner eines Repos ist. */
  worktrees: event('git.worktrees', worktrees, { role: 'state' }),
  /**
   * Wie Worktrees in der Umgebung gehen (worktree-management/09), vor jeder
   * Liste von `worktrees`: `none` heißt „Kein Git“ statt einer leeren Liste.
   */
  worktreeSupport: event('git.worktree-support', v.picklist(WORKTREE_SUPPORT), { role: 'state' }),
  /**
   * Der Diff einer Datei aus „Geänderte Dateien“, „Offene Änderungen“
   * (worktree-management/30) oder einem Commit (34), nur lesend. Der Hauptprozess
   * nimmt nur Pfade aus seiner eigenen Liste. Die Gründe: `WORKTREE_DIFF_REASONS`.
   */
  worktreeDiff: request('git.worktree-diff', {
    in: worktreeDiffTarget,
    out: v.variant('ok', [
      v.object({ ok: v.literal(true), ...diff.entries }),
      v.object({ ok: v.literal(false), reason: v.picklist(WORKTREE_DIFF_REASONS) })
    ]),
    reads: true
  }),
  /**
   * Eine Datei aus der Ansicht eines Worktrees, der nicht in der Umgebung liegt
   * (worktree-management/16): öffnet sie mit dem Programm des Systems, wie
   * „Datei öffnen“ bei einem Ticket aus einem Worktree. `file` relativ zum
   * Worktree. `unknown`: kein Worktree, den das Fenster kennt, oder die Datei
   * bliebe nicht darin; `failed`: Das System öffnete sie nicht.
   */
  openWorktreeFile: request('git.open-worktree-file', {
    in: v.object({ path: worktreePath.entries.path, file: filledPath }),
    out: opened
  }),
  /**
   * Eine Datei aus der Ansicht eines Worktrees neben dem Ordner, die das Programm
   * des Systems nie öffnet (Programmcode, worktree-management/16): zeigt sie nur
   * lesend in der Vorschau des Feldes `slot`; ihr Inhalt kommt wie bei
   * `preview.show` über `preview.update` (mit `file` als Pfad), beendet wird mit
   * `preview.show` ohne Pfad. `file` relativ zum Worktree. `unknown`: kein
   * Worktree, den das Fenster kennt, oder die Datei bliebe nicht darin;
   * `stale`: Das Feld hat inzwischen anderes gemeldet.
   */
  showWorktreeFile: request('git.show-worktree-file', {
    in: v.object({ slot: paneId, path: worktreePath.entries.path, file: filledEntry }),
    out: v.object({ kind: v.picklist(['shown', 'unknown', 'stale']) }),
    reads: true
  }),
  /**
   * Verwirft den halb angelegten Worktree (worktree-management/17, Q42): mit
   * `--force` und `branch -D`, nur wenn der Hauptprozess frisch bestätigt, dass
   * er ihn in diesem Lauf halb angelegt hat und der Branch keine Commits hat.
   */
  discardIncomplete: request('git.discard-incomplete', {
    in: worktreePath,
    out: v.variant('ok', [
      v.object({ ok: v.literal(true) }),
      v.object({ ok: v.literal(false), reason: v.picklist(DISCARD_INCOMPLETE_REASONS), gitMessage })
    ])
  }),
  /**
   * Die Befehle der Vorbereitung, die der Nutzer für die Umgebung des Fensters
   * zugelassen hat (Q34), für „Workflow konfigurieren › Worktrees“
   * (worktree-management/19); ohne Zustimmung keine.
   */
  setupApproval: request('git.setup-approval', {
    in: none,
    out: v.object({ commands: v.optional(v.array(v.string())) }),
    reads: true
  }),
  /**
   * „Vorbereiten“ an einem nicht vorbereiteten Worktree der Umgebung dieses
   * Fensters (worktree-management/20): dieselbe Vorbereitung wie beim Anlegen.
   * Ohne `approved` erst die Dateien, dann die Befehle, falls zugelassen (Q34),
   * sonst `approval`; mit `approved` (nach „Ausführen“) nur noch die Befehle.
   * Die Schritte kommen als `preparation` mit derselben `requestId`.
   */
  prepareWorktree: request('git.prepare-worktree', {
    in: v.object({
      path: worktreePath.entries.path,
      requestId,
      chat: v.exactOptional(
        v.strictObject({
          providerId: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
          branch: v.pipe(v.string(), v.nonEmpty(), v.maxLength(255))
        })
      ),
      approved: v.exactOptional(v.pipe(v.array(v.string()), v.maxLength(100)))
    }),
    out: prepareAgainAnswer
  }),
  /** „Abbrechen“ (worktree-management/20, wie Q40): bricht „Vorbereiten“ mit dieser `requestId` in diesem Fenster ab. */
  cancelPreparation: request('git.cancel-preparation', { in: v.object({ requestId }), out: nothing }),
  /** Der Schritt von „Vorbereiten“, der gerade beginnt: `copying` die Dateien, `setup` die Befehle. */
  preparation: event('git.preparation', v.object({ requestId: v.number(), phase: v.picklist(['copying', 'setup']) }), {
    role: 'stream'
  }),
  /** „Zustimmung entziehen“ (worktree-management/19): Danach fragt Minimap vor der Vorbereitung wieder. */
  revokeSetupApproval: request('git.revoke-setup-approval', { in: none, out: v.object({ ok: v.boolean() }) })
}
