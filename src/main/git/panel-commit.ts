import { createHash } from 'node:crypto'
import { messages } from '../../shared/i18n/current'
import { OPERATION_MARKERS } from '../../shared/git/checkout-status'
import { validCommit } from '../../shared/git/panel-policy'
import type { GitAction, GitActionOutcome } from '../../shared/git/git-actions'
import { lastOutputLine } from '../../shared/git/action-outcome'
import { isFullHash } from '../../shared/git/history'
import type { CommitReview } from '../../shared/git/working-changes'
import { stagedStamp } from './commit-review'
import { failure, output, readHead, type PanelRun } from './panel-run'
import { intended, publishCommit } from './panel-push'
import type { VisibleGitEnd } from './visible-git'

type Commit = Extract<GitAction, { kind: 'commit' | 'amend' }>
const initial = '(initial)'
const hash = (raw: string) => createHash('sha256').update(raw).digest('hex')
const kept = (result: GitActionOutcome): GitActionOutcome => (result.ok ? result : { ...result, commitKept: true })

async function currentReview(run: PanelRun, review: CommitReview) {
  const states = await Promise.all(OPERATION_MARKERS.map(({ name }) => run.files.kind(run.target.gitDir + '/' + name)))
  if (states.some(Boolean)) return false
  const status = output(await run.cli.status(run.target.root, 'removal'))
  const now = readHead(status)
  if (!status || !now || now.branch !== review.branch || now.head !== review.head) return false
  if (status.split('\0').some((row) => row.startsWith('u '))) return false
  return stagedStamp(status) === review.stamp && run.current()
}

async function inspect(run: PanelRun, head: string) {
  if (head === initial) return { parents: '', message: '' }
  const info = output(await run.cli.panelCommitInfo(run.target.root, head))
  const split = info?.indexOf('\0') ?? -1
  if (!info || split < 0) return
  return { parents: info.slice(0, split), message: info.slice(split + 1).trim() }
}

async function approveAmend(run: PanelRun, review: CommitReview) {
  if (!isFullHash(review.head)) return false
  const refs = output(await run.cli.publishedRefs(run.target.root, review.head))
  if (refs === '') {
    const status = output(await run.cli.status(run.target.root))
    if (status && (!status.includes('# branch.upstream ') || /# branch\.ab \+[1-9]/.test(status))) return true
  }
  if (!run.current()) return false
  const words = messages().gitCommit.amendWarning
  return run.confirm({ title: words.title, body: words.body(review.branch, review.head), action: words.action })
}

function argumentsFor(action: Commit) {
  const args = ['--no-replace-objects', 'commit']
  if (action.kind === 'amend') args.push('--amend')
  if (action.message?.trim()) args.push('-m', action.message.trim())
  else args.push('--no-edit')
  return args
}

/** Während der gesamten nativen Ausführung ist der echte Index für andere
 * Git-Schreiber gesperrt. Die Arbeitsfassung folgt Hooks und Signaturregeln. */
async function commitWithIndex(run: PanelRun, action: Commit, review: CommitReview): Promise<VisibleGitEnd> {
  if (!run.current() || !(await run.validate())) return { reason: 'refused' }
  const index = await run.files.acquireIndex?.(run.target.gitDir)
  if (!index) return { reason: 'refused' }
  let end: VisibleGitEnd
  try {
    end = await run.launch(argumentsFor(action), () => currentReview(run, review), { indexFile: index.path })
  } catch {
    return { reason: 'lost' }
  }
  if ('reason' in end && (end.reason === 'lost' || end.reason === 'interrupted')) return end
  const success = 'exitCode' in end && end.exitCode === 0
  if (!(await index.finish(success))) return { reason: 'lost' }
  return end
}

async function afterCommit(run: PanelRun, review: CommitReview, parents: string, message: string) {
  const next = readHead(output(await run.cli.status(run.target.root)))
  if (!next || next.branch !== review.branch || !isFullHash(next.head)) return
  const info = await inspect(run, next.head)
  if (!info || info.parents !== parents) return
  const delta = output(await run.cli.panelCommitDelta(run.target.root, review.head, next.head))
  if (delta === undefined) return
  return { head: next.head, changed: hash(delta) !== review.stamp || info.message !== message }
}

async function complete(
  run: PanelRun,
  action: Commit,
  review: CommitReview,
  previous: { parents: string; message: string }
): Promise<GitActionOutcome> {
  const parents = action.kind === 'amend' ? previous.parents : review.head === initial ? '' : review.head
  const result = await afterCommit(run, review, parents, action.message?.trim() || previous.message)
  if (!result) return kept(failure('uncertain'))
  if (result.changed) {
    remember(run, result.head)
    return { ok: false, reason: 'changed-commit', commitKept: true, changed: result.head }
  }
  return { ok: true, commit: result.head }
}

function remember(run: PanelRun, head: string) {
  const key = run.target.repository
  const pending = run.pendingReview.get(key) ?? new Set<string>()
  pending.add(head)
  run.pendingReview.set(key, pending)
}

async function recovery(run: PanelRun, review: CommitReview): Promise<GitActionOutcome> {
  run.uncertain()
  const next = readHead(output(await run.cli.status(run.target.root)))
  if (next && next.branch === review.branch && next.head !== review.head && isFullHash(next.head)) {
    remember(run, next.head)
    return { ok: false, reason: 'index-recovery', changed: next.head }
  }
  return failure('index-recovery')
}

async function commitLocal(run: PanelRun, action: Commit, review: CommitReview): Promise<GitActionOutcome> {
  if (action.kind === 'amend' && !(await approveAmend(run, review))) return failure('cancelled')
  const previous = await inspect(run, review.head)
  if (!previous || !run.current()) return failure('refused')
  const end = await commitWithIndex(run, action, review)
  if ('reason' in end)
    return end.reason === 'lost' || end.reason === 'interrupted' ? recovery(run, review) : failure(end.reason)
  if (end.exitCode) return failure('failed', lastOutputLine(end.output))
  return complete(run, action, review, previous).catch(() => kept(failure('uncertain')))
}

export async function panelCommit(run: PanelRun, action: Commit): Promise<GitActionOutcome> {
  const review = action.review
  if (!review || !validCommit(action, review, review.stamp !== hash('')) || !(await currentReview(run, review)))
    return failure('refused')
  if (action.kind === 'amend' || !action.publish) return commitLocal(run, action, review)
  const target = await intended(run, review, action.publish.remote)
  const result = await commitLocal(run, action, review)
  if (!result.ok) return result
  if (!target || !result.commit) return kept(failure('refused'))
  if (!run.current()) return kept(failure('cancelled'))
  return kept(await publishCommit(run, target, result.commit).catch(() => failure('uncertain')))
}
