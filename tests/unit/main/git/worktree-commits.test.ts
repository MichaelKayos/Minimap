import { describe, expect, it, vi } from 'vitest'
import history from '@fixtures/git/history.json'
import table from '@fixtures/git/worktree-details.json'
import lineTable from '@fixtures/git/diff-lines.json'
import { createWorktreeReads } from '@src/main/git/worktree-reads'
import { MAX_KEPT_COMMITS, MAX_KEPT_LISTS } from '@src/main/git/worktree-commits'
import type { GitRun } from '@src/main/ports/git-cli'
import { MAX_COMMIT_FILES } from '@src/shared/git/commit-details'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

// Inhalt eines Commits und Diff darin (worktree-management/34, Q55, ADR 0016), über die Liste der Ansicht.

const KARTE = '/repo.worktrees/karte'
const PLAN = '/repo.worktrees/plan'
const PATCH = lineTable.patches[0]!.patch
const [message] = history.messages
const [files] = table.changedFiles
const HASH = 'b'.repeat(40)

/** Der n-te Commit, als voller Hash. */
const nth = (index: number) => index.toString(16).padStart(40, '0')
const logOf = (hashes: readonly string[]) =>
  gitOutput(hashes.map((hash) => `${hash}\0Ada Lovelace\x001796904000\0Karte\0`).join(''))

/**
 * Git mit zwei Worktrees in jedem Repo; `logs` nennt die Commits je Branch. `started`
 * sind alle `git`, die seit dem Aufbau der Ansicht starteten.
 */
function setup(
  logs: Record<string, readonly string[]> = { karte: [HASH] },
  answers: Parameters<typeof fakeGitCli>[0] = {}
) {
  const cli = fakeGitCli({
    listWorktrees: (repo) =>
      gitOutput(
        `worktree ${repo}\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n` +
          `worktree ${KARTE}\nHEAD ${'f'.repeat(40)}\nbranch refs/heads/karte\n\n` +
          `worktree ${PLAN}\nHEAD ${'e'.repeat(40)}\nbranch refs/heads/plan\n\n`
      ),
    status: gitOutput(table.uncommitted[0]!.output),
    commitLog: (_repo, _base, branch) => logOf(logs[branch] ?? []),
    changedFiles: files!.run as GitRun,
    countCommits: gitOutput('1\n'),
    commitMessage: message!.run as GitRun,
    commitFiles: files!.run as GitRun,
    commitPatch: gitOutput(PATCH),
    ...answers
  })
  const memory = { recall: () => ({ owner: { kind: 'none' as const } }), isOwn: () => true }
  const sources = {
    cli,
    files: fakeWorktreeFiles(['/repo', '/andere', KARTE, PLAN]),
    platform: 'posix' as const,
    log: { error: vi.fn() }
  }
  const reads = createWorktreeReads(sources, memory as never)
  return {
    ...reads,
    cli,
    diffIn: (path: string, hash = HASH, worktree: string | null = KARTE) =>
      reads.diff('/repo', { worktree, comparison: { kind: 'commit', hash }, path }),
    /** Was `act` an `git` startet, mit `status`. */
    async started(act: () => Promise<unknown>) {
      const before = [cli.calls.length, cli.statusCalls.length] as const
      await act()
      return [...cli.calls.slice(before[0]), ...cli.statusCalls.slice(before[1])]
    },
    callsOf: (command: string) => cli.calls.filter((call) => call.command === command).map(({ args }) => args)
  }
}

const unlisted = { ok: false, reason: 'unlisted' }

describe('Inhalt eines Commits aus der Liste der Ansicht', () => {
  it('liest Nachricht ohne Betreff und Dateien im Hauptordner, je Hash einmal', async () => {
    const { details, commitContent, callsOf } = setup()
    await details('/repo', KARTE)
    const expected = {
      ok: true,
      body: message!.expected!.body,
      files: files!.expected,
      fileCount: files!.expected!.length
    }
    expect(await Promise.all([commitContent('/repo', KARTE, HASH), commitContent('/repo', KARTE, HASH)])).toEqual([
      expected,
      expected
    ])
    // Auch nach einer neuen Meldung, die die Liste neu liest.
    await details('/repo', KARTE)
    expect(await commitContent('/repo', KARTE, HASH)).toEqual(expected)
    expect(callsOf('commitMessage')).toEqual([['/repo', HASH]])
    expect(callsOf('commitFiles')).toEqual([['/repo', HASH]])
  })

  it('nennt höchstens so viele Dateien wie die Ansicht und zählt alle', async () => {
    const names = Array.from({ length: MAX_COMMIT_FILES + 1 }, (_, index) => `f${index}`)
    const { details, commitContent, diffIn } = setup(undefined, {
      commitFiles: gitOutput(
        names.map((name) => `:000000 100644 0000000 6772730 A\0${name}\0`).join('') +
          names.map((name) => `1\t0\t${name}\0`).join('')
      )
    })
    await details('/repo', KARTE)
    const read = await commitContent('/repo', KARTE, HASH)
    expect(read.ok && [read.files.length, read.fileCount]).toEqual([MAX_COMMIT_FILES, MAX_COMMIT_FILES + 1])
    expect(await diffIn(names[MAX_COMMIT_FILES - 1]!)).toMatchObject({ ok: true })
    expect(await diffIn(names[MAX_COMMIT_FILES]!)).toEqual(unlisted)
  })

  it.each(['commitMessage', 'commitFiles'] as const)(
    'sagt Git zu %s nichts Lesbares, ist es `git`, und der nächste Versuch liest neu',
    async (command) => {
      let broken = true
      const good = command === 'commitMessage' ? message!.run : files!.run
      const { details, commitContent, diffIn } = setup(undefined, {
        [command]: () => (broken ? { stdout: '', stderr: 'fatal', exitCode: 128 } : good)
      })
      await details('/repo', KARTE)
      expect(await commitContent('/repo', KARTE, HASH)).toEqual({ ok: false, reason: 'git' })
      expect(await diffIn('alt.txt')).toEqual({ ok: false, reason: 'git' })
      broken = false
      expect(await commitContent('/repo', KARTE, HASH)).toMatchObject({ ok: true })
    }
  )
})

describe('Nur Commits der eigenen Liste: Alles andere startet kein git', () => {
  const outside = [
    'c'.repeat(40),
    'b'.repeat(8),
    'B'.repeat(40),
    `${HASH}^`,
    `${HASH}\0`,
    'HEAD',
    'main',
    '',
    '-n1',
    '--output=/tmp/x'
  ]
  it.each(outside)('%j', async (hash) => {
    const { details, commitContent, diffIn, started } = setup()
    await details('/repo', KARTE)
    expect(
      await started(async () => {
        expect(await commitContent('/repo', KARTE, hash)).toEqual(unlisted)
        expect(await diffIn('alt.txt', hash)).toEqual(unlisted)
      })
    ).toEqual([])
  })

  it('ohne gezeigte Liste, im Hauptordner und in einem fremden Ordner gibt es keinen', async () => {
    const { details, commitContent, diffIn, started } = setup()
    expect(await started(() => commitContent('/repo', KARTE, HASH))).toEqual([])
    expect(await commitContent('/repo', KARTE, HASH)).toEqual(unlisted)
    await details('/repo', KARTE)
    await details('/repo', null)
    await details('/repo', '/etc')
    expect(
      await started(async () => {
        expect(await diffIn('alt.txt', HASH, null)).toEqual(unlisted)
        expect(await commitContent('/repo', '/etc', HASH)).toEqual(unlisted)
        expect(await commitContent('/repo', '/repo', HASH)).toEqual(unlisted)
      })
    ).toEqual([])
  })

  it('ein schon gelesener Commit gilt nicht für einen anderen Worktree oder eine andere Umgebung', async () => {
    const { details, commitContent, started } = setup({ karte: [HASH], plan: [nth(1)] })
    await details('/repo', KARTE)
    await details('/repo', PLAN)
    expect(await commitContent('/repo', KARTE, HASH)).toMatchObject({ ok: true })
    expect(
      await started(async () => {
        expect(await commitContent('/repo', PLAN, HASH)).toEqual(unlisted)
        expect(await commitContent('/andere', KARTE, HASH)).toEqual(unlisted)
      })
    ).toEqual([])
  })

  it('steht er nach einem neuen Blick nicht mehr in der Liste, gibt es ihn nicht mehr', async () => {
    const logs: Record<string, string[]> = { karte: [HASH] }
    const { details, commitContent } = setup(logs)
    await details('/repo', KARTE)
    expect(await commitContent('/repo', KARTE, HASH)).toMatchObject({ ok: true })
    logs['karte'] = [nth(1)]
    await details('/repo', KARTE)
    expect(await commitContent('/repo', KARTE, HASH)).toEqual(unlisted)
  })
})

describe('Der Speicher je Hash', () => {
  it('verwechselt gleiche Hashes zweier Umgebungen nicht', async () => {
    const { details, commitContent, callsOf } = setup(undefined, {
      commitMessage: (repo) => gitOutput(`${HASH}\0\0Ada\x001796904000\0Betreff\n\n${repo}\n\0`)
    })
    await details('/repo', KARTE)
    await details('/andere', KARTE)
    expect(await commitContent('/repo', KARTE, HASH)).toMatchObject({ body: '/repo' })
    expect(await commitContent('/andere', KARTE, HASH)).toMatchObject({ body: '/andere' })
    expect(await commitContent('/repo', KARTE, HASH)).toMatchObject({ body: '/repo' })
    expect(callsOf('commitMessage')).toEqual([
      ['/repo', HASH],
      ['/andere', HASH]
    ])
  })

  it('wächst nicht über seine Grenze: Der am längsten nicht gebrauchte Commit geht zuerst', async () => {
    const hashes = Array.from({ length: MAX_KEPT_COMMITS + 1 }, (_, index) => nth(index))
    const { details, commitContent, callsOf } = setup({ karte: hashes })
    await details('/repo', KARTE)
    for (const hash of hashes.slice(0, MAX_KEPT_COMMITS)) await commitContent('/repo', KARTE, hash)
    await commitContent('/repo', KARTE, hashes[0]!)
    await commitContent('/repo', KARTE, hashes.at(-1)!)
    expect(callsOf('commitFiles')).toHaveLength(MAX_KEPT_COMMITS + 1)
    await commitContent('/repo', KARTE, hashes[0]!)
    expect(callsOf('commitFiles')).toHaveLength(MAX_KEPT_COMMITS + 1)
    await commitContent('/repo', KARTE, hashes[1]!)
    expect(callsOf('commitFiles')).toHaveLength(MAX_KEPT_COMMITS + 2)
  })

  it('merkt sich auch die Listen nur von begrenzt vielen Worktrees', async () => {
    const { details, commitContent } = setup()
    for (let index = 0; index <= MAX_KEPT_LISTS; index++) await details(`/repo${index}`, KARTE)
    expect(await commitContent('/repo0', KARTE, HASH)).toEqual(unlisted)
    expect(await commitContent('/repo1', KARTE, HASH)).toMatchObject({ ok: true })
  })
})

describe('Der Diff einer Datei in einem Commit', () => {
  it('vergleicht im Hauptordner gegen den ersten Elter, mit Art und Zeilen aus der Liste des Commits', async () => {
    const { details, diffIn, callsOf, started } = setup()
    await details('/repo', KARTE)
    expect(await diffIn('alt.txt')).toEqual({
      ok: true,
      patch: PATCH,
      truncated: false,
      change: 'modified',
      from: null,
      lines: { added: 2, deleted: 1 },
      range: null
    })
    expect(callsOf('commitPatch')).toEqual([['/repo', HASH, ['alt.txt']]])
    // Der Inhalt ist gelesen: Danach startet nur noch der Diff selbst.
    expect(await started(() => diffIn('weg.txt'))).toHaveLength(1)
  })

  it('gibt bei einer Umbenennung beide Pfade, den alten aus der Liste des Commits', async () => {
    const { details, diffIn, callsOf } = setup()
    await details('/repo', KARTE)
    expect(await diffIn('nachher mit ü.md')).toMatchObject({ ok: true, change: 'renamed', from: 'vorher.md' })
    expect(callsOf('commitPatch')).toEqual([['/repo', HASH, ['nachher mit ü.md', 'vorher.md']]])
  })

  it.each([
    '../geheim.txt',
    '/etc/passwd',
    'C:\\Windows\\win.ini',
    './alt.txt',
    'alt.txt/',
    'ALT.TXT',
    'vorher.md',
    ':(top)',
    '.',
    '',
    '--output=/tmp/x',
    'bleibt.txt'
  ])('%j steht nicht in der Liste des Commits: kein git', async (path) => {
    const { details, commitContent, diffIn, started } = setup()
    await details('/repo', KARTE)
    await commitContent('/repo', KARTE, HASH)
    expect(
      await started(async () => {
        expect(await diffIn(path)).toEqual(unlisted)
      })
    ).toEqual([])
  })

  it('ist der Commit noch nicht gelesen, liest ein fremder Pfad nur dessen Liste, nie einen Diff', async () => {
    const { details, diffIn, started } = setup()
    await details('/repo', KARTE)
    const calls = await started(async () => {
      expect(await diffIn('../geheim.txt')).toEqual(unlisted)
    })
    expect(calls).toEqual([
      { command: 'commitMessage', args: ['/repo', HASH] },
      { command: 'commitFiles', args: ['/repo', HASH] }
    ])
  })

  it('sagt Git zum Diff nichts Lesbares, ist es `git`', async () => {
    const { details, diffIn } = setup(undefined, { commitPatch: { reason: 'timeout' } })
    await details('/repo', KARTE)
    expect(await diffIn('alt.txt')).toEqual({ ok: false, reason: 'git' })
  })
})

describe('zwei Lesungen der Ansicht zugleich: Nur die jüngste gilt', () => {
  const NEW = nth(2)

  /** Zwei Lesungen desselben Worktrees; die Antwort der ersten auf `log` kommt erst mit `finishOld`. */
  async function overlapping(old: () => GitRun) {
    const logs = { karte: [HASH] }
    const reads = setup(logs)
    const answer = reads.cli.commitLog
    let finishOld = () => {}
    const waiting = new Promise<void>((resolve) => (finishOld = resolve))
    vi.spyOn(reads.cli, 'commitLog').mockImplementationOnce(async () => {
      await waiting
      return old()
    })
    const first = reads.details('/repo', KARTE)
    logs.karte = [NEW]
    vi.mocked(reads.cli.commitLog).mockImplementation(answer)
    const second = reads.details('/repo', KARTE)
    return { ...reads, first, second, finishOld }
  }

  it('endet die ältere zuletzt, bleibt die Liste der neueren', async () => {
    const { commitContent, first, second, finishOld } = await overlapping(() => logOf([HASH]))
    await second
    finishOld()
    await first
    expect(await commitContent('/repo', KARTE, NEW)).toMatchObject({ ok: true })
    expect(await commitContent('/repo', KARTE, HASH)).toEqual(unlisted)
  })

  it('auch eine ältere, die nichts las, löscht die neuere Liste nicht', async () => {
    const { commitContent, first, second, finishOld } = await overlapping(() => gitOutput('', 128))
    await second
    finishOld()
    await first
    expect(await commitContent('/repo', KARTE, NEW)).toMatchObject({ ok: true })
  })

  it('eine Lesung eines anderen Worktrees stört nicht', async () => {
    const { details, commitContent } = setup({ karte: [HASH], plan: [NEW] })
    await Promise.all([details('/repo', KARTE), details('/repo', PLAN)])
    expect(await commitContent('/repo', KARTE, HASH)).toMatchObject({ ok: true })
    expect(await commitContent('/repo', PLAN, NEW)).toMatchObject({ ok: true })
  })
})
