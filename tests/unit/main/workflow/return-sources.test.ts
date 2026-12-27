import { workflowStores } from '@tests/fakes/workflow-profile'
import { fileReviews } from '@src/main/adapters/app-data/file-review'
import { describe, it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { ticket } from '@tests/unit/builders'
import { memoryAppData } from '@tests/fakes/app-data'
import { captureCode, changedSinceReturn, returnSources } from '@src/main/workflow/return-sources'
import type { ReviewParts } from '@src/main/workflow/review-parts'
import type { ReviewThreadsMain } from '@src/main/workflow/review-threads'
import { gitOutput } from '@tests/fakes/git-cli'
import { fakePage } from '@tests/fakes/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeReviewThreads, message, uid } from '@tests/fakes/review-threads'
import { acceptedReview, gitWorkflow } from '@src/main/git'

/** Die Abnahmen aus `file-reviews.json`, wie der Port `Git` sie liest. */
const noReviews = () => acceptedReview(fileReviews(memoryAppData().appData))
/** Der Port aus den Antworten von `git`. */
const workflowOf = (cli: object) => gitWorkflow(cli as Parameters<typeof gitWorkflow>[0])

const root = absolutePath('/test')
const item = ticket({ worktree: '/tree' })
const head = 'a'.repeat(40)
const choice = { worktree: '/tree', head }
const file = { path: 'a.ts', from: null, change: 'untracked' as const, staging: 'unstaged' as const }
type Open = { path: string; from: null; change: 'modified' | 'untracked'; staging: 'unstaged' }
function setup(uncommitted: Open[] = [file]) {
  const details = vi.fn(async () => ({
    ok: true as const,
    head,
    locked: false,
    files: [],
    fileCount: 0,
    uncommitted,
    commits: [],
    ahead: 0,
    behind: 0
  }))
  return {
    details,
    viewsOf: () => [
      { path: '/tree', owner: { kind: 'none' as const }, since: 1, base: 'main', branch: 'new', state: null }
    ],
    reviewDiff: vi.fn(async () => ({
      binary: false,
      hunks: [{ header: '@@', lines: [{ kind: 'added' as const, text: 'neu', old: null, new: 1 }] }]
    })),
    reviewText: vi.fn(async () => ({ text: 'neu\n' }))
  }
}
it('sichert den offenen Patch und den vollständigen Inhalt neuer Dateien im gewählten Worktree', async () => {
  const trees = setup()
  const captured = await captureCode(root, item, choice, trees, [], noReviews())
  expect(captured).toMatchObject({
    head,
    worktree: '/tree',
    open: [{ ...file, patch: { hunks: [{ header: '@@' }] }, text: 'neu\n' }]
  })
})
it('ersetzt einen verschwundenen oder fremden Worktree nie durch eine andere Kopie', async () => {
  const trees = setup()
  const data = noReviews()
  expect(await captureCode(root, item, { ...choice, worktree: '/other' }, trees, [], data)).toBeNull()
  expect(trees.details).not.toHaveBeenCalled()
  const gone = { ...trees, details: async () => ({ ok: false as const, reason: 'unknown' as const }) }
  expect(await captureCode(root, item, choice, gone, [], data)).toBeNull()
  expect(trees.reviewDiff).not.toHaveBeenCalled()
})
it('kennzeichnet eine nicht mehr vollständig lesbare neue Datei als fehlend', async () => {
  const trees = { ...setup(), reviewText: async () => ({ reason: 'unreadable' as const }) }
  const result = await captureCode(root, item, choice, trees, [], noReviews())
  expect(result).toMatchObject({ open: [{ path: 'a.ts', text: null }], complete: false })
})

it('vergleicht Commits und offene Patches und weist fremde Historien ab', async () => {
  const trees = setup()
  const before = 'b'.repeat(40)
  const code = { ...choice, head: before, files: [], open: [], accepted: [], complete: true }
  const git = {
    isMerged: vi.fn(async () => gitOutput('')),
    changedFiles: vi.fn(async () => gitOutput(':100644 100644 abc def M\0b.ts\0' + '1\t1\tb.ts\0'))
  }
  const sources = {
    git: workflowOf(git),
    review: noReviews(),
    trees: { ...trees, reviewDiff: async () => ({ ...(await trees.reviewDiff()), stamp: 'a'.repeat(64) }) },
    sessions: async () => []
  }
  expect(await changedSinceReturn(sources, root, { code, ticket: item }, head)).toEqual(['b.ts', 'a.ts'])
  expect(git.changedFiles).toHaveBeenCalledWith(root, before, head)
  git.isMerged.mockResolvedValue(gitOutput('', 1))
  expect(await changedSinceReturn(sources, root, { code, ticket: item }, head)).toBeNull()
  expect(await changedSinceReturn(sources, root, { code: null, ticket: item }, head)).toBeNull()
  expect(git.changedFiles).toHaveBeenCalledOnce()
})

it.each(['binary', 'too-large', 'unreadable'] as const)(
  'bescheinigt bei %s keinen vollständigen Inhaltsvergleich',
  async (reason) => {
    const trees = { ...setup(), reviewDiff: async () => ({ reason }) }
    const code = await captureCode(root, item, choice, trees, [], noReviews())
    expect(code?.complete).toBe(false)
    expect(code?.fingerprint).toBeUndefined()
    expect(code?.partialFingerprint).toMatch(/^[a-f0-9]{64}$/)
  }
)

const own = (path: string, change: 'modified' | 'untracked') => ({
  path,
  from: null,
  change,
  staging: 'unstaged' as const
})
const artifacts = [own(item.path, 'modified'), own('.scratch/alpha/issues/assets/', 'untracked')]
function withArtifacts() {
  const trees = setup(artifacts)
  const stamped = async (_root: unknown, request: { file: string }) =>
    request.file.endsWith('/')
      ? ({ reason: 'unreadable' } as const)
      : { ...(await trees.reviewDiff()), stamp: 'a'.repeat(64) }
  return { ...trees, reviewDiff: stamped }
}

it('nennt den Code trotz Urteil und Belegordner im Worktree vollständig und sauber, behält aber alle offenen Dateien', async () => {
  const trees = withArtifacts()
  const code = await captureCode(root, item, choice, trees, [], noReviews())
  expect(code).toMatchObject({ complete: true, open: [{ path: item.path }, { path: artifacts[1]!.path }] })
  expect(code?.fingerprint).toBeUndefined()
  expect(code?.partialFingerprint).toBeUndefined()
})

it('zählt Prüfartefakte seit der Rückgabe nicht als geänderte Dateien', async () => {
  const trees = withArtifacts()
  const code = { ...choice, files: [], open: [], accepted: [], complete: true }
  const git = { isMerged: vi.fn(async () => gitOutput('')), changedFiles: vi.fn(async () => gitOutput('')) }
  const sources = {
    git: workflowOf(git),
    review: noReviews(),
    trees,
    sessions: async () => []
  }
  expect(await changedSinceReturn(sources, root, { code, ticket: item }, head)).toEqual([])
})

describe('Gespräch der Prüfung über die Fähigkeit review-threads (erweiterungen/27)', () => {
  const sender = fakePage(1)
  const chatId = uid(900)
  const link = { threadId: uid(3), chatId }
  function partsWith(threads: () => ReviewThreadsMain | undefined): ReviewParts {
    return {
      reviewThreads: threads,
      files: memoryFiles({}),
      board: { state: {} } as ReviewParts['board'],
      ...workflowStores(),
      registry: { environmentOf: () => ({ path: root, name: 'Test' }) }
    }
  }
  const chatOf = (parts: ReviewParts) => returnSources(parts, sender, root, root).sources(item, undefined)

  it('ohne Anbieter: kein Gespräch, `missing` nennt chat, kein Wurf', async () => {
    const result = await chatOf(partsWith(() => undefined))
    expect(result.chat).toBeNull()
    expect(result.missing).toContain('chat')
  })

  it('geht der Anbieter aus, gilt beim nächsten Aufruf der Weg ohne Anbieter, ohne Neustart', async () => {
    const answers: (ReviewThreadsMain | undefined)[] = [
      fakeReviewThreads({ root, links: [{ path: item.path, link }], messages: { [chatId]: [message(1)] } }),
      undefined
    ]
    const parts = partsWith(() => answers.shift())
    const first = await chatOf(parts)
    expect(first.chat).toMatchObject({ chatId, messages: [{ id: uid(1) }] })
    expect(first.missing).not.toContain('chat')
    const second = await chatOf(parts)
    expect(second.chat).toBeNull()
    expect(second.missing).toContain('chat')
  })

  it('antwortet root mit unavailable, gibt es kein Gespräch', async () => {
    const threads = fakeReviewThreads({ reason: 'unavailable', links: [{ path: item.path, link }] })
    const result = await chatOf(partsWith(() => threads))
    expect(result.chat).toBeNull()
    expect(result.missing).toContain('chat')
  })

  it('fehlt der Chat im Stand, bleibt das Gespräch mit messages: null und `missing` nennt chat', async () => {
    const threads = fakeReviewThreads({ root, links: [{ path: item.path, link }] })
    const result = await chatOf(partsWith(() => threads))
    expect(result.chat).toMatchObject({ chatId, messages: null })
    expect(result.missing).toContain('chat')
  })

  it('wirft der Anbieter beim Lesen des Chats, bleibt das Gespräch mit messages: null', async () => {
    const threads = fakeReviewThreads({ root, links: [{ path: item.path, link }] })
    const throwing = { ...threads, messages: () => Promise.reject(new Error('weg')) }
    const result = await chatOf(partsWith(() => throwing))
    expect(result.chat).toMatchObject({ chatId, messages: null })
    expect(result.missing).toContain('chat')
  })
})
