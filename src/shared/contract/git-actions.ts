/**
 * Vertrag für die schreibenden Aktionen der Git-Leiste (ADR 0022,
 * git-integration/04). Ein eigener Bereich neben `git`: Lesen bleibt dort,
 * Schreiben steht hier. Jede Aktion gilt dem Hauptordner der Umgebung des
 * Fensters; einen Pfad zum Ordner nimmt der Vertrag nicht an (I12).
 */
import * as v from 'valibot'
import { publishTag } from '../git/administration'
import { MAX_ACTION_PATHS, MAX_MESSAGE_CHARS } from '../git/action-args'
import { COMMIT_SUGGEST_REASONS, type CommitSuggestOutcome } from '../git/commit-suggest'
import { GIT_ACTION_REASONS, type GitAction, type GitActionOutcome } from '../git/git-actions'
import type { CommitReview } from '../git/working-changes'
import type { FolderSession } from '../git/main-folder-sessions'
import { gitInstallation, gitRequirement } from '../git/git-requirement'
import { sessionStatuses } from '../session'
import { event, message, none, nothing, request, schemaOf } from './define'
import { requestId, sessionId, fullHash } from './values'
import { revisionEdit } from '../git/revision-edit'
import { indexSelection } from '../git/partial-index'
import { rebaseEdit } from '../git/rebase-plan'
import { conflictResolution } from '../git/conflict-blocks'

const name = v.pipe(v.string(), v.minLength(1), v.maxLength(1024))
const digest = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
export const commitReview = schemaOf<CommitReview>()(
  v.object({
    branch: name,
    head: name,
    stamp: digest,
    firstTargets: v.exactOptional(v.array(v.object({ remote: name, targets: v.array(name) }))),
    firstTarget: v.exactOptional(name),
    chooseRemote: v.exactOptional(v.literal(true)),
    remotesStamp: v.exactOptional(digest),
    location: digest,
    push: v.exactOptional(
      v.object({
        remote: name,
        target: v.pipe(v.string(), v.maxLength(1024)),
        endpoint: digest,
        choices: v.exactOptional(v.array(name))
      })
    )
  })
)
const paths = v.pipe(v.array(v.pipe(v.string(), v.minLength(1), v.maxLength(4096))), v.maxLength(MAX_ACTION_PATHS))
const text = v.pipe(v.string(), v.maxLength(MAX_MESSAGE_CHARS))
const stash = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const operation = v.picklist(['merge', 'rebase'])
const remoteBranch = { remote: name, branch: name }

/** Jede Aktion aus `GitAction`; Namen und Pfade prüft der Hauptprozess noch einmal (`writeArgs`). */
const action = schemaOf<GitAction>()(
  v.variant('kind', [
    v.object({ kind: v.literal('stage'), paths }),
    v.object({ kind: v.literal('revision'), edit: revisionEdit }),
    v.object({ kind: v.literal('partial-index'), selection: indexSelection }),
    v.object({ kind: v.literal('interactive-rebase'), edit: rebaseEdit }),
    v.object({ kind: v.literal('resolve-file'), resolution: conflictResolution }),
    v.object({ kind: v.literal('unstage'), paths }),
    v.object({
      kind: v.literal('commit'),
      message: text,
      review: v.exactOptional(commitReview),
      manual: v.exactOptional(v.literal(true)),
      publish: v.exactOptional(v.object({ remote: v.exactOptional(name) }))
    }),
    v.object({ kind: v.literal('amend'), message: v.exactOptional(text), review: v.exactOptional(commitReview) }),
    v.object({ kind: v.literal('switch'), branch: name }),
    v.object({ kind: v.literal('create-branch'), branch: name }),
    v.object({ kind: v.literal('track'), ...remoteBranch }),
    v.object({ kind: v.literal('delete-branch'), branch: name, force: v.exactOptional(v.boolean()) }),
    v.object({ kind: v.literal('discard'), tracked: paths, untracked: paths, proof: v.exactOptional(digest) }),
    v.object({ kind: v.literal('stash-push'), message: v.exactOptional(text) }),
    v.object({ kind: v.literal('stash-apply'), index: stash, hash: v.exactOptional(name) }),
    v.object({
      kind: v.literal('stash-pop'),
      index: stash,
      hash: v.exactOptional(name),
      proof: v.exactOptional(digest)
    }),
    v.object({
      kind: v.literal('stash-drop'),
      index: stash,
      hash: v.exactOptional(name),
      proof: v.exactOptional(digest)
    }),
    v.object({ kind: v.literal('abort'), operation }),
    v.object({ kind: v.literal('continue'), operation }),
    v.object({
      kind: v.literal('fetch'),
      source: v.exactOptional(v.strictObject({ remote: name, unshallow: v.boolean() }))
    }),
    v.object({ kind: v.literal('pull'), mode: v.picklist(['ff-only', 'merge', 'rebase']) }),
    v.object({ kind: v.literal('push'), source: v.exactOptional(commitReview), through: v.exactOptional(fullHash) }),
    v.object({ kind: v.literal('push-upstream'), source: v.exactOptional(commitReview), ...remoteBranch }),
    publishTag,
    v.object({ kind: v.literal('force-push') }),
    v.object({
      kind: v.literal('delete-remote-branch'),
      ...remoteBranch,
      proof: v.exactOptional(digest),
      tip: v.exactOptional(name)
    })
  ])
)

const receipt = v.exactOptional(
  v.object({ folder: v.string(), saved: paths, restored: paths, remaining: v.array(v.string()) })
)
const result = schemaOf<GitActionOutcome>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true), commit: v.exactOptional(name), discard: receipt }),
    v.object({
      ok: v.literal(false),
      reason: v.picklist(GIT_ACTION_REASONS),
      gitMessage: v.exactOptional(v.string()),
      commitKept: v.exactOptional(v.literal(true)),
      changed: v.exactOptional(name),
      discard: receipt
    })
  ])
)

const suggestResult = schemaOf<CommitSuggestOutcome>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true), message: text }),
    v.object({ ok: v.literal(false), reason: v.picklist(COMMIT_SUGGEST_REASONS) })
  ])
)

const folderSessions = schemaOf<FolderSession[]>()(
  v.array(v.object({ id: sessionId, title: v.nullable(v.string()), status: v.nullable(v.picklist(sessionStatuses)) }))
)

/** Ein sichtbarer Lauf in diesem Fenster, nach der `requestId` seiner Anfrage `run`. */
const runOf = v.object({ requestId })

export const gitActions = {
  discardPreview: request('git-actions.discard-preview', {
    in: v.object({ tracked: paths, untracked: paths }),
    out: v.nullable(digest),
    reads: true
  }),
  publishing: event('git-actions.publishing', v.object({ requestId, force: v.boolean() }), { role: 'command' }),
  question: event(
    'git-actions.question',
    v.object({ requestId, title: v.string(), body: v.string(), action: v.string() }),
    { role: 'command' }
  ),
  answer: message('git-actions.answer', { in: v.object({ requestId, confirmed: v.boolean() }) }),
  installationChanged: event('git-actions.installation-changed', gitInstallation, { role: 'state' }),
  requirement: request('git-actions.requirement', {
    in: v.object({ refresh: v.boolean() }),
    out: gitRequirement,
    reads: true
  }),
  /**
   * Führt eine Aktion im Hauptordner aus und wartet auf ihr Ende. Höchstens
   * eine je Ordner zugleich (sonst `busy`); danach kommt der Zustand des
   * Checkouts neu (`git.checkout`). Fetch, Pull und Push laufen sichtbar: ihre
   * Ausgabe kommt als `output`, eine Abfrage von Git als `prompt` (I6), beides
   * mit derselben `requestId`. Die Oberfläche zeigt die Sitzungsliste vorab.
   * Die Belegung prüft der Hauptprozess bei der Ausführung erneut (I4).
   */
  run: request('git-actions.run', { in: v.object({ requestId, action }), out: result }),
  /** Was der Nutzer im aufgeklappten Terminal des Laufs `requestId` tippt; geht nur an dieses `git`. */
  input: message('git-actions.input', { in: v.object({ requestId, data: v.pipe(v.string(), v.maxLength(4096)) }) }),
  /** Die Größe des Terminals des Laufs `requestId`. */
  resize: message('git-actions.resize', {
    in: v.object({
      requestId,
      cols: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1000)),
      rows: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1000))
    })
  }),
  /** „Abbrechen“: beendet den sichtbaren Lauf `requestId` dieses Fensters samt allem, was er startete; er endet mit `cancelled`. */
  cancel: request('git-actions.cancel', { in: runOf, out: nothing }),
  /** Ausgabe eines sichtbaren Laufs, auch solange das Terminal zu ist. */
  output: event('git-actions.output', v.object({ requestId: v.number(), data: v.string() }), { role: 'stream' }),
  /** Git fragt im Lauf `requestId` etwas: Das Terminal klappt auf (I6). Höchstens einmal je Lauf. */
  prompt: event('git-actions.prompt', runOf, { role: 'command' }),
  /**
   * Die Sessions, die gerade im Hauptordner arbeiten (nicht in einem Worktree,
   * nicht beendet), frisch gelesen: für die Rückfrage vor Wechseln, Pull,
   * Verwerfen und Stash (I4). null, wenn sich die Belegung nicht klären lässt.
   */
  sessionsInFolder: request('git-actions.sessions-in-folder', {
    in: none,
    out: v.nullable(v.union([folderSessions, v.literal('preview-unavailable')])),
    reads: true
  }),
  /** Schlägt über `claude -p` eine Commit-Nachricht aus dem vorgemerkten Diff im Hauptordner vor (git-integration/07, I10). */
  suggestCommit: request('git-actions.suggest-commit', { in: runOf, out: suggestResult }),
  /** Bricht den laufenden Vorschlag `requestId` dieses Fensters ab. */
  cancelSuggest: request('git-actions.cancel-suggest', { in: runOf, out: nothing })
}
