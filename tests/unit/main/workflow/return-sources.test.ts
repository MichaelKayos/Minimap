import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { ticket } from '@tests/unit/builders'
import { memoryAppData } from '@tests/fakes/app-data'
import { captureCode, changedSinceReturn } from '@src/main/workflow/return-sources'
import { gitOutput } from '@tests/fakes/git-cli'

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
  const captured = await captureCode(root, item, choice, trees, [], memoryAppData().appData)
  expect(captured).toMatchObject({
    head,
    worktree: '/tree',
    open: [{ ...file, patch: { hunks: [{ header: '@@' }] }, text: 'neu\n' }]
  })
})
it('ersetzt einen verschwundenen oder fremden Worktree nie durch eine andere Kopie', async () => {
  const trees = setup()
  const data = memoryAppData().appData
  expect(await captureCode(root, item, { ...choice, worktree: '/other' }, trees, [], data)).toBeNull()
  expect(trees.details).not.toHaveBeenCalled()
  const gone = { ...trees, details: async () => ({ ok: false as const, reason: 'unknown' as const }) }
  expect(await captureCode(root, item, choice, gone, [], data)).toBeNull()
  expect(trees.reviewDiff).not.toHaveBeenCalled()
})
it('kennzeichnet eine nicht mehr vollständig lesbare neue Datei als fehlend', async () => {
  const trees = { ...setup(), reviewText: async () => ({ reason: 'unreadable' as const }) }
  const result = await captureCode(root, item, choice, trees, [], memoryAppData().appData)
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
    git,
    trees: { ...trees, reviewDiff: async () => ({ ...(await trees.reviewDiff()), stamp: 'a'.repeat(64) }) },
    inbox: { current: () => undefined },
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
    const code = await captureCode(root, item, choice, trees, [], memoryAppData().appData)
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
  const code = await captureCode(root, item, choice, trees, [], memoryAppData().appData)
  expect(code).toMatchObject({ complete: true, open: [{ path: item.path }, { path: artifacts[1]!.path }] })
  expect(code?.fingerprint).toBeUndefined()
  expect(code?.partialFingerprint).toBeUndefined()
})

it('zählt Prüfartefakte seit der Rückgabe nicht als geänderte Dateien', async () => {
  const trees = withArtifacts()
  const code = { ...choice, files: [], open: [], accepted: [], complete: true }
  const git = { isMerged: vi.fn(async () => gitOutput('')), changedFiles: vi.fn(async () => gitOutput('')) }
  const sources = { git, trees, inbox: { current: () => undefined }, sessions: async () => [] }
  expect(await changedSinceReturn(sources, root, { code, ticket: item }, head)).toEqual([])
})
