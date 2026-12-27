import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/stashes.json'
import { readPatch, readStashes, readStashFiles, type GitBarSources } from '@src/main/git/git-bar'
import type { GitRun } from '@src/main/ports/git-cli'
import type { GitFiles } from '@src/main/ports/git-files'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'

const [listCase] = table.lists as unknown as [{ run: GitRun; expected: object[] }]
const [trackedCase, untrackedCase] = table.files as unknown as [{ run: GitRun }, { run: GitRun }]
const STASH = 'bf3a88b5251df4a75175569c6b14c0cea4cff337'
const LOOSE = '5a76cd6b07b8afe1c8b0517cd819b2211533a74c'

const repoFiles: GitFiles = {
  kind: async (entry) => (entry === '/repo/.git' ? 'directory' : undefined),
  readText: async () => undefined
}

function sources(answers: Parameters<typeof fakeGitCli>[0]) {
  const cli = fakeGitCli(answers)
  return {
    cli,
    sources: { cli, files: repoFiles, platform: 'posix', readText: async () => undefined } satisfies GitBarSources
  }
}

describe('readStashes (git-integration/10)', () => {
  it('liest die Liste im obersten Ordner des Checkouts', async () => {
    const { cli, sources: git } = sources({ stashList: listCase.run })
    expect(await readStashes('/repo/app', git)).toMatchObject({ ok: true, stashes: listCase.expected })
    expect(cli.calls).toEqual([{ command: 'stashList', args: ['/repo'] }])
  })

  it('ohne Repo startet kein git; ohne git „missing“, unlesbar „git“', async () => {
    const none = sources({})
    expect(await readStashes('/anderswo', none.sources)).toEqual({ ok: false, reason: 'no-repo' })
    expect(none.cli.calls).toEqual([])
    expect(await readStashes('/repo', none.sources)).toEqual({ ok: false, reason: 'missing' })
    const broken = sources({ stashList: gitOutput('kaputt\0') }).sources
    expect(await readStashes('/repo', broken)).toEqual({ ok: false, reason: 'git' })
  })
})

describe('readStashFiles (git-integration/10)', () => {
  it('verfolgte aus `stash show`, nicht verfolgte aus dem dritten Elter', async () => {
    const { cli, sources: git } = sources({ stashFiles: trackedCase.run, commitFiles: untrackedCase.run })
    const read = await readStashFiles('/repo', { hash: STASH, untracked: LOOSE }, git)
    if (!read.ok) throw new Error(read.reason)
    expect(read.fileCount).toBe(3)
    expect(read.files.map(({ path, untracked }) => [path, untracked])).toEqual([
      ['liesmich.md', false],
      ['src/karte.ts', false],
      ['notiz.txt', true]
    ])
    expect(cli.calls.map(({ command, args }) => [command, args[1]])).toEqual([
      ['stashFiles', STASH],
      ['commitFiles', LOOSE]
    ])
  })

  it('ohne nicht verfolgte Dateien nur `stash show`', async () => {
    const { cli, sources: git } = sources({ stashFiles: trackedCase.run })
    const read = await readStashFiles('/repo', { hash: STASH, untracked: null }, git)
    expect(read.ok && read.files).toHaveLength(2)
    expect(cli.calls.map(({ command }) => command)).toEqual(['stashFiles'])
  })

  it('ein unbekannter Stash oder ein unlesbarer dritter Elter ist „git“', async () => {
    const gone = sources({ stashFiles: gitOutput('', 128) }).sources
    expect(await readStashFiles('/repo', { hash: STASH, untracked: null }, gone)).toEqual({ ok: false, reason: 'git' })
    const loose = sources({ stashFiles: trackedCase.run, commitFiles: gitOutput('', 128) }).sources
    expect(await readStashFiles('/repo', { hash: STASH, untracked: LOOSE }, loose)).toEqual({
      ok: false,
      reason: 'git'
    })
  })
})

describe('readPatch eines Stashes (git-integration/10)', () => {
  it('zeigt die Datei als Diff des Commits gegen seinen ersten Elter', async () => {
    const { cli, sources: git } = sources({ commitPatch: gitOutput('@@ -1 +1 @@\n-a\n+b\n') })
    const target = { kind: 'stash', index: 1, hash: LOOSE, path: 'notiz.txt', from: null } as const
    expect(await readPatch('/repo', target, git)).toEqual({
      ok: true,
      patch: '@@ -1 +1 @@\n-a\n+b\n',
      truncated: false
    })
    expect(cli.calls).toEqual([{ command: 'commitPatch', args: ['/repo', LOOSE, ['notiz.txt']] }])
  })
})
