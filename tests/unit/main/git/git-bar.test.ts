import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import historyTable from '@fixtures/git/history.json'
import workingTable from '@fixtures/git/working-changes.json'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import {
  readCommit,
  readHistory,
  readPatch,
  readSyncInfo,
  readWorkingState,
  type GitBarSources
} from '@src/main/git/git-bar'
import type { GitRun } from '@src/main/ports/git-cli'
import type { GitFiles } from '@src/main/ports/git-files'
import { MAX_PATCH_BYTES } from '@src/shared/git/diff-lines'
import { pathPlatformFor } from '@src/shared/path-containment'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'

const [lineCase, mergedCase] = historyTable.logs as unknown as [{ run: GitRun }, { run: GitRun }]
const [messageCase] = historyTable.messages as unknown as [{ run: GitRun; expected: object }]
const [filesCase] = historyTable.files as unknown as [{ run: GitRun; expected: object[] }]
const [state] = workingTable.states as unknown as [
  { status: string; staged: GitRun; unstaged: GitRun; expected: object }
]
const MERGE = 'e833074972071fa374bba429cbc1dfa0865752c0'
const HASH = '01d46b9043208c62746b7041f830ed7602a11242'

/** Ein Repo in `/repo`; die Umgebung kann ein Ordner darin sein. */
const repoFiles: GitFiles = {
  kind: async (entry) => (entry === '/repo/.git' ? 'directory' : undefined),
  readText: async () => undefined
}

function sources(
  answers: Parameters<typeof fakeGitCli>[0],
  readText = vi.fn(async () => undefined as string | undefined),
  readInside = vi.fn(async () => undefined as string | undefined)
) {
  const cli = fakeGitCli(answers)
  return {
    cli,
    readText,
    readInside,
    sources: { cli, files: repoFiles, platform: 'posix', readText, readInside } satisfies GitBarSources
  }
}

describe('readWorkingState (git/06)', () => {
  it('liest Status und beide Diffs im obersten Ordner des Checkouts, auch aus einem Unterordner', async () => {
    const { cli, sources: git } = sources({
      status: gitOutput(state.status),
      workingFiles: (_repo, staged) => (staged ? state.staged : state.unstaged)
    })
    const statusSpy = vi.spyOn(cli, 'status')
    expect(await readWorkingState('/repo/app', git)).toEqual({
      ok: true,
      ...state.expected,
      review: {
        branch: 'main',
        head: '86573a36e0cea75568a18d72597c229b797877d7',
        stamp: expect.any(String),
        location: expect.any(String)
      }
    })
    expect(statusSpy).toHaveBeenCalledWith('/repo', 'removal')
    expect(cli.calls.map(({ args }) => args)).toEqual([['/repo', true], ['/repo', false], ['/repo']])
  })

  it('löst Dateien in nicht verfolgten Ordnern einzeln auf', async () => {
    const { cli, sources: git } = sources({
      status: gitOutput(`# branch.oid ${HASH}\0# branch.head main\0? neu/a.txt\0`),
      workingFiles: gitOutput('')
    })
    const statusSpy = vi.spyOn(cli, 'status')
    expect(await readWorkingState('/repo', git)).toEqual({
      ok: true,
      review: expect.objectContaining({
        branch: 'main',
        head: HASH,
        stamp: expect.any(String),
        location: expect.any(String)
      }),
      head: HASH,
      branch: 'main',
      upstream: null,
      changes: [
        {
          path: 'neu/a.txt',
          from: null,
          change: 'untracked',
          staging: 'unstaged',
          staged: null,
          unstaged: null
        }
      ]
    })
    expect(statusSpy).toHaveBeenCalledWith('/repo', 'removal')
  })

  it('ohne Repo startet kein git', async () => {
    const { cli, sources: git } = sources({})
    expect(await readWorkingState('/anderswo', git)).toEqual({ ok: false, reason: 'no-repo' })
    expect(cli.statusCalls).toEqual([])
  })

  it('ohne git „missing“, bei Fehlern „git“', async () => {
    expect(await readWorkingState('/repo', sources({}).sources)).toEqual({ ok: false, reason: 'missing' })
    const broken = sources({ status: gitOutput('', 128), workingFiles: gitOutput('') }).sources
    expect(await readWorkingState('/repo', broken)).toEqual({ ok: false, reason: 'git' })
    const unreadable = sources({ status: gitOutput('kein status'), workingFiles: gitOutput('') }).sources
    expect(await readWorkingState('/repo', unreadable)).toEqual({ ok: false, reason: 'git' })
  })
})

describe('readHistory (git/06)', () => {
  it('liest einen mehr als verlangt und holt zu jedem Merge seine Commits und ihre Zahl', async () => {
    const { cli, sources: git } = sources({
      history: lineCase.run,
      mergedCommits: mergedCase.run,
      countCommits: gitOutput('2\n')
    })
    const read = await readHistory('/repo', 3, git)
    if (!read.ok) throw new Error(read.reason)
    expect(read.more).toBe(true)
    expect(read.line.map(({ subject }) => subject)).toEqual([
      'Readme: zweite Zeile',
      'Merge pull request #7 from ada/karte',
      'Readme'
    ])
    expect(read.line[0]!.merged).toBeNull()
    expect(read.line[1]!.merged?.count).toBe(2)
    expect(read.line[1]!.merged?.commits.map(({ subject }) => subject)).toEqual([
      'Karte heißt Plan',
      'Karte: drei groß'
    ])
    expect(cli.calls.filter(({ command }) => command === 'history').map(({ args }) => args)).toEqual([['/repo', 4]])
    expect(cli.calls.find(({ command }) => command === 'mergedCommits')?.args).toEqual([
      '/repo',
      'd156c93bd998ea1cd986eda977f9f4cb09912044',
      HASH
    ])
  })

  it('ein Merge, zu dem Git nichts Lesbares sagt, bleibt ohne Seitenlinie; die Zahl fehlt einzeln', async () => {
    const git = sources({
      history: lineCase.run,
      mergedCommits: gitOutput('', 128),
      countCommits: gitOutput('')
    }).sources
    const read = await readHistory('/repo', 100, git)
    if (!read.ok) throw new Error(read.reason)
    expect(read.more).toBe(false)
    expect(read.line.find(({ hash }) => hash === MERGE)?.merged).toBeNull()
    const counted = await readHistory(
      '/repo',
      100,
      sources({ history: lineCase.run, mergedCommits: mergedCase.run }).sources
    )
    expect(counted.ok && counted.line.find(({ hash }) => hash === MERGE)?.merged?.count).toBeNull()
  })

  it('ohne lesbaren Verlauf ein Grund', async () => {
    expect(await readHistory('/repo', 10, sources({ history: gitOutput('', 128) }).sources)).toEqual({
      ok: false,
      reason: 'git'
    })
    expect(await readHistory('/repo', 10, sources({}).sources)).toEqual({ ok: false, reason: 'missing' })
  })
})

describe('readCommit (git/06)', () => {
  it('Nachricht und Dateien eines Commits', async () => {
    const git = sources({ commitMessage: messageCase.run, commitFiles: filesCase.run }).sources
    expect(await readCommit('/repo', HASH, git)).toEqual({
      ok: true,
      ...messageCase.expected,
      files: filesCase.expected,
      fileCount: 1
    })
  })

  it('ein unbekannter Commit ist „git“', async () => {
    const git = sources({ commitMessage: gitOutput('', 128), commitFiles: gitOutput('', 128) }).sources
    expect(await readCommit('/repo', HASH, git)).toEqual({ ok: false, reason: 'git' })
  })
})

describe('readPatch (git/06)', () => {
  it('eine Datei eines Commits, bei Umbenennung mit beiden Pfaden', async () => {
    const { cli, sources: git } = sources({ commitPatch: gitOutput('@@ -1 +1 @@\n-a\n+b\n') })
    expect(await readPatch('/repo', { kind: 'commit', hash: HASH, path: 'neu.md', from: 'alt.md' }, git)).toEqual({
      ok: true,
      patch: '@@ -1 +1 @@\n-a\n+b\n',
      truncated: false
    })
    expect(cli.calls[0]?.args).toEqual(['/repo', HASH, ['neu.md', 'alt.md']])
  })

  it('vorgemerkt und geändert im Arbeitsordner', async () => {
    const { cli, sources: git } = sources({ workingPatch: gitOutput('') })
    await readPatch('/repo', { kind: 'staged', path: 'a.txt', from: null }, git)
    await readPatch('/repo', { kind: 'unstaged', path: 'a.txt', from: null }, git)
    expect(cli.calls.map(({ args }) => args)).toEqual([
      ['/repo', true, ['a.txt']],
      ['/repo', false, ['a.txt']]
    ])
  })

  it('eine neue Datei wird gelesen, nicht verglichen; nur innerhalb des Checkouts', async () => {
    const {
      cli,
      readInside,
      sources: git
    } = sources(
      {},
      undefined,
      vi.fn(async () => 'neu\n')
    )
    expect(await readPatch('/repo/app', { kind: 'untracked', path: 'app/neu.txt', from: null }, git)).toEqual({
      ok: true,
      patch: '@@ -0,0 +1,1 @@\n+neu\n',
      truncated: false
    })
    expect(readInside).toHaveBeenCalledWith('/repo', 'app/neu.txt', MAX_PATCH_BYTES)
    expect(await readPatch('/repo', { kind: 'untracked', path: '../geheim', from: null }, git)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(await readPatch('/repo', { kind: 'untracked', path: 'ordner/', from: null }, git)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(cli.calls).toEqual([])
  })

  it('verweigert neue Dateien hinter einem Symlink-Ordner außerhalb des Checkouts', async () => {
    const base = await mkdtemp(join(tmpdir(), 'minimap-git-bar-symlink-'))
    try {
      const repo = join(base, 'repo')
      const outside = join(base, 'draussen')
      await mkdir(join(repo, '.git'), { recursive: true })
      await mkdir(outside, { recursive: true })
      await writeFile(join(repo, 'drin.txt'), 'ok\n')
      await writeFile(join(outside, 'geheim.txt'), 'secret\n')
      await symlink(outside, join(repo, 'link'), 'junction')
      const git: GitBarSources = {
        cli: fakeGitCli({}),
        files: nodeGitFiles,
        platform: pathPlatformFor(process.platform),
        readText: (target, maxBytes) => nodeGitFiles.readTextLimited!(target, maxBytes),
        readInside: (root, relative, maxBytes) => nodeGitFiles.readTextInside!(root, relative, maxBytes)
      }
      expect(await readPatch(repo, { kind: 'untracked', path: 'drin.txt', from: null }, git)).toEqual({
        ok: true,
        patch: '@@ -0,0 +1,1 @@\n+ok\n',
        truncated: false
      })
      expect(await readPatch(repo, { kind: 'untracked', path: 'link/geheim.txt', from: null }, git)).toEqual({
        ok: false,
        reason: 'unknown'
      })
    } finally {
      await rm(base, { recursive: true, force: true })
    }
  })

  it('kürzt einen langen Diff am Ende einer Zeile', async () => {
    const line = `+${'x'.repeat(99)}\n`
    const git = sources({ workingPatch: gitOutput(line.repeat(MAX_PATCH_BYTES / 100 + 5)) }).sources
    const read = await readPatch('/repo', { kind: 'unstaged', path: 'a.txt', from: null }, git)
    if (!read.ok) throw new Error(read.reason)
    expect(read.truncated).toBe(true)
    expect(read.patch.length).toBeLessThanOrEqual(MAX_PATCH_BYTES)
    expect(read.patch.endsWith('\n')).toBe(true)
  })

  it('ohne git „missing“', async () => {
    expect(await readPatch('/repo', { kind: 'unstaged', path: 'a', from: null }, sources({}).sources)).toEqual({
      ok: false,
      reason: 'missing'
    })
  })
})

describe('readSyncInfo (git-integration/08)', () => {
  it('erkennt einen flachen Klon ohne Netzabfrage', async () => {
    const deps = sources({}).sources
    const files: GitFiles = {
      ...repoFiles,
      kind: async (path) => (path === '/repo/.git/shallow' ? 'file' : repoFiles.kind(path))
    }
    expect(await readSyncInfo('/repo', { ...deps, files })).toMatchObject({ ok: true, shallow: true })
  })
  it('liest FETCH_HEAD mtime und Remotes aus .git/config ohne git zu starten', async () => {
    const cli = fakeGitCli({})
    const files: GitFiles = {
      ...repoFiles,
      mtime: vi.fn(async (target) => (target === '/repo/.git/FETCH_HEAD' ? 1_796_900_000_000 : undefined))
    }
    const readText = vi.fn(async (target: string) =>
      target === '/repo/.git/config' ? '[remote "origin"]\n[remote "upstream"]\n' : undefined
    )
    expect(await readSyncInfo('/repo/app', { cli, files, platform: 'posix', readText })).toEqual({
      ok: true,
      fetchedAt: 1_796_900_000_000,
      remotes: ['origin', 'upstream']
    })
    expect(cli.calls).toEqual([])
    expect(cli.statusCalls).toEqual([])
  })

  it('ohne FETCH_HEAD ist fetchedAt null; ohne Repo „no-repo“', async () => {
    expect(await readSyncInfo('/repo', sources({}).sources)).toEqual({ ok: true, fetchedAt: null, remotes: [] })
    expect(await readSyncInfo('/anderswo', sources({}).sources)).toEqual({ ok: false, reason: 'no-repo' })
  })
})
