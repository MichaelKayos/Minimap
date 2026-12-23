import { createHash } from 'node:crypto'
import { currentTicket, returnArchive } from './return-history'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { ticketWorktrees, patchVersion } from '../../shared/git/ticket-changes'
import type { UncommittedFile } from '../../shared/git/worktree-details'
import { isFullHash } from '../../shared/git/history'
import { isReviewArtifact, withoutReviewArtifacts } from '../../shared/git/review-artifacts'
import type { GitReview, GitWorkflow } from '../ports/git'
import type { Ticket } from '../../shared/workflow/model'
import { repetitions } from '../../shared/workflow/repeat-check'
import type { ReturnSnapshot, ReviewSelection } from '../../shared/workflow/return-history'
import type { Session } from '../../shared/session'
import { createWorkflowRuns } from '../workflows'
import type { Connection } from '../ports/connection'
import type { ReturnSources, ReviewParts, ReviewTrees as Trees } from './review-parts'
import { createReviewThreads } from './review-threads'

async function openFile(root: AbsolutePath, path: string, file: UncommittedFile, trees: Trees) {
  const request = { path, file: file.path, source: 'open' as const }
  const diff = await trees.reviewDiff(root, request)
  const patch = 'reason' in diff || diff.binary ? null : diff
  if (file.change !== 'untracked' && file.change !== 'added') return { ...file, patch, text: null }
  const source = await trees.reviewText(root, request)
  const text = 'text' in source ? source.text : null
  const mismatch =
    file.change === 'untracked' &&
    text !== null &&
    patch?.stamp &&
    createHash('sha256').update(text).digest('hex') !== patch.stamp
  return { ...file, patch: mismatch ? null : patch, text }
}

async function openChanges(root: AbsolutePath, worktree: string, trees: Trees, entries: UncommittedFile[]) {
  const open = []
  for (const entry of entries) open.push(await openFile(root, worktree, entry, trees))
  return open
}

function completePatch(file: Awaited<ReturnType<typeof openFile>>) {
  const needsText = file.change === 'untracked' || file.change === 'added'
  const readable = file.change !== 'conflict' && !file.path.endsWith('/') && !!file.patch?.stamp
  return readable && (!needsText || file.text !== null)
}

/** Die Auswahl der Seite allein erlaubt keinen Lesezugriff. Nur der zu diesem
 * Ticket gehörende aktive Worktree und daraus die frisch gelisteten Dateien. */
export async function captureCode(
  root: AbsolutePath,
  item: Ticket,
  choice: ReviewSelection | undefined,
  trees: Trees,
  sessions: Session[],
  review: Pick<GitReview, 'accepted'>
): Promise<ReturnSnapshot['code']> {
  const candidates = ticketWorktrees(item, trees.viewsOf(root), (id) => sessions.find((s) => s.id === id))
  const selected = choice
    ? candidates.find((t) => t.path === choice.worktree)
    : candidates.length === 1
      ? candidates[0]
      : undefined
  if (!selected) return null
  const worktree = selected.path
  const current = await trees.details(root, worktree)
  if (!current.ok || (choice && current.head !== choice.head)) return null
  const { head = null, files, uncommitted } = current
  const read = await review.accepted(root, { ticket: item.path, worktree })
  if ('reason' in read) return null
  const accepted = read.value
  const open = await openChanges(root, worktree, trees, uncommitted ?? [])
  const after = await trees.details(root, worktree)
  const stable = after.ok && after.head === head && JSON.stringify(after.uncommitted) === JSON.stringify(uncommitted)
  if (!stable) return null
  // Minimaps eigene Prüfartefakte (Q3, Q73) gehören nicht zum geprüften Stand; der
  // Fingerabdruck übergeht sie wie die Oberfläche, der Snapshot behält alle offenen Dateien.
  const code = open.filter((file) => !isReviewArtifact(file, item.path))
  const version = await patchVersion(
    worktree,
    withoutReviewArtifacts(current, item.path),
    code.map((file) => file.patch?.stamp ?? null),
    (text) => createHash('sha256').update(text).digest('hex')
  )
  const complete = !!(head && files && files.length === current.fileCount && code.every(completePatch))
  return { worktree, head, files, open, accepted, complete, ...version }
}

async function captureChat(
  parts: ReviewParts,
  sender: Connection,
  root: AbsolutePath,
  path: string
): Promise<ReturnSnapshot['chat']> {
  const threads = parts.reviewThreads?.()
  if (!threads) return null
  const found = await createReviewThreads(parts.registry, parts.reviewProfile, threads).reviewThread({ path }, sender)
  if ('reason' in found) return null
  const { thread } = found
  if (!thread.chatId) return { ...thread, messages: [] }
  const read = await threads.messages({ root, chatId: thread.chatId }).catch(() => ({ reason: 'unavailable' as const }))
  return { ...thread, messages: 'value' in read ? read.value : null }
}

export function returnSources(
  parts: ReviewParts,
  sender: Connection,
  root: AbsolutePath | undefined,
  environment: AbsolutePath
) {
  async function codeOf(item: Ticket, selection: ReviewSelection | undefined) {
    const source = parts.returnSources
    if (!source || !selection) return null
    const sessions = await source.sessions(environment).catch(() => [])
    return captureCode(environment, item, selection, source.trees, sessions, source.review).catch(() => null)
  }
  return {
    codeOf,
    data: parts.reviewProfile,
    async sources(item: Ticket, selection: ReviewSelection | undefined) {
      const missing: ReturnSnapshot['missing'] = []
      const chat = root ? await captureChat(parts, sender, root, item.path).catch(() => null) : null
      if (!chat?.messages || chat.pending) missing.push('chat')
      const runs = createWorkflowRuns(parts.workflows, environment).list()
      const checks =
        'runs' in runs
          ? [
              ...repetitions(
                item,
                runs.runs.reverse().map((run) => ({ run }))
              ).values()
            ]
          : []
      if ('reason' in runs) missing.push('checks')
      const independent = (await parts.automaticReview?.read(environment, item.path).catch(() => null)) ?? null
      if (!independent || independent.state === 'unavailable') missing.push('independent')
      const code = await codeOf(item, selection)
      if (!code?.complete) missing.push('code')
      return { code, chat, checks, independent, missing }
    }
  }
}

export function readReturns(parts: ReviewParts, root: AbsolutePath, environment: AbsolutePath, path: EntryPath) {
  const { reviewProfile, files } = parts
  return returnArchive(reviewProfile, root, path).history(currentTicket(parts.board.state, files, environment, path))
}

async function committedSince(
  git: Pick<GitWorkflow, 'isMerged' | 'changedFiles'>,
  root: AbsolutePath,
  before: string,
  head: string
) {
  if (before === head) return new Set<string>()
  const ancestor = await git.isMerged(root, before, head)
  if ('reason' in ancestor || !ancestor.value) return
  const files = await git.changedFiles(root, before, head)
  if ('value' in files) return new Set(files.value.map((file) => file.path))
  return
}

/** Git vergleicht nur bekannte Commits desselben Worktrees. Bei geänderter
 * Historie wäre ein Drei-Punkt-Vergleich kein Vergleich seit der Rückgabe. */
export async function changedSinceReturn(
  sources: ReturnSources | undefined,
  root: AbsolutePath,
  last: Pick<ReturnSnapshot, 'code' | 'ticket'>,
  head: string
) {
  const { code, ticket } = last
  if (!sources?.git || !code?.complete || !code.head || !isFullHash(code.head) || !isFullHash(head)) return null
  const trees = sources.trees
  const path = code.worktree
  if (!trees.viewsOf(root).some((tree) => tree.path === path)) return null
  const read = await trees.details(root, path)
  if (!read.ok || read.head !== head) return null
  // Die Rückgabe selbst schreibt ins Ticket; Minimaps Prüfartefakte sind keine Codeänderung.
  const { uncommitted } = withoutReviewArtifacts(read, ticket.path)
  if (!uncommitted) return null
  const changed = await committedSince(sources.git, root, code.head, head)
  if (!changed) return null
  const before = code.open.filter((file) => !isReviewArtifact(file, ticket.path))
  const old = new Map(before.map((file) => [file.path, file.patch?.stamp]))
  for (const entry of uncommitted) {
    const patch = await trees.reviewDiff(root, { path, file: entry.path, source: 'open' })
    if ('reason' in patch || !patch.stamp) return null
    if (old.get(entry.path) !== patch.stamp) changed.add(entry.path)
    old.delete(entry.path)
  }
  return [...new Set([...changed, ...old.keys()])]
}
