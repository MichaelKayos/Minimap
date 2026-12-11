import { describe, expect, it, vi } from 'vitest'
import table from '@fixtures/git/worktree-details.json'
import { worktreeDetails, worktreeFileInside, worktreeFileToOpen } from '@src/main/git/worktree-details'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import type { AppData } from '@src/main/ports/app-data'
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

const HEAD = 'f7bf1b0b61470349f2b79768c434b663fef501f8'
const WORKTREE = '/repo.worktrees/karte'
const BRANCH = 'minimap/feat/01-a'
const [log] = table.commitLogs
const [diff] = table.changedFiles
const [status] = table.uncommitted

/** `git worktree list --porcelain` für `/repo` und einen Worktree. */
function listing({ branch = BRANCH, locked = false }: { branch?: string | null; locked?: boolean } = {}): GitRun {
  return gitOutput(
    `worktree /repo\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n` +
      `worktree ${WORKTREE}\nHEAD ${HEAD}\n${branch ? `branch refs/heads/${branch}` : 'detached'}\n` +
      `${locked ? 'locked\n' : ''}\n`
  )
}

/** Das Gedächtnis; `own` sagt, ob Minimap den Worktree angelegt hat, `base` seine gemerkte Basis. */
function memoryOf({ own = true, base }: { own?: boolean; base?: string } = {}) {
  const entry = { owner: { kind: 'none' }, ...(base ? { base } : {}) }
  const appData = {
    read: () => ({ '/repo': own ? { [WORKTREE]: entry } : {} }),
    setKey: vi.fn(),
    update: vi.fn()
  } as unknown as AppData
  return createWorktreeMemory(appData, { error: vi.fn() }, 'posix')
}

/** Git für einen Worktree mit zwei Commits voraus, einem zurück und den aufgezeichneten Ausgaben. */
function gitWith(answers: Parameters<typeof fakeGitCli>[0] = {}) {
  return fakeGitCli({
    listWorktrees: listing(),
    status: gitOutput(status!.output),
    commitLog: log!.run as GitRun,
    changedFiles: diff!.run as GitRun,
    countCommits: (_repo, base) => gitOutput(base === 'main' ? '2\n' : '1\n'),
    ...answers
  })
}

const sourcesOf = (cli: ReturnType<typeof fakeGitCli>, files = fakeWorktreeFiles(['/repo', WORKTREE])) => ({
  cli,
  files,
  platform: 'posix' as const,
  log: { error: vi.fn() }
})

describe('worktreeDetails: was im Worktree passiert ist', () => {
  it('nennt Commit, Commits voraus und zurück, Commits, committete und nicht committete Dateien', async () => {
    const cli = gitWith()
    const result = await worktreeDetails('/repo', WORKTREE, sourcesOf(cli), memoryOf())
    expect(result).toEqual({
      ok: true,
      head: HEAD,
      locked: false,
      ahead: 2,
      behind: 1,
      commits: log!.expected,
      files: diff!.expected,
      fileCount: diff!.expected!.length,
      uncommitted: status!.expected!.files
    })
  })

  it('liest im Hauptordner, nur `status` im Ordner des Worktrees, voraus und zurück mit vertauschten Namen', async () => {
    const cli = gitWith()
    await worktreeDetails('/repo', WORKTREE, sourcesOf(cli), memoryOf())
    expect(cli.statusCalls).toEqual([WORKTREE])
    const calls = cli.calls.map(({ command, args }) => [command, ...args])
    expect(calls).toContainEqual(['commitLog', '/repo', 'main', BRANCH])
    expect(calls).toContainEqual(['changedFiles', '/repo', 'main', BRANCH])
    expect(calls).toContainEqual(['countCommits', '/repo', 'main', BRANCH])
    expect(calls).toContainEqual(['countCommits', '/repo', BRANCH, 'main'])
  })

  it('misst an der gemerkten Basis, nicht am Branch des Hauptordners', async () => {
    const cli = gitWith()
    await worktreeDetails('/repo', WORKTREE, sourcesOf(cli), memoryOf({ base: 'develop' }))
    expect(cli.calls.find(({ command }) => command === 'commitLog')?.args).toEqual(['/repo', 'develop', BRANCH])
  })

  it('ohne Branch misst sie am Commit', async () => {
    const cli = gitWith({ listWorktrees: listing({ branch: null }) })
    await worktreeDetails('/repo', WORKTREE, sourcesOf(cli), memoryOf())
    expect(cli.calls.find(({ command }) => command === 'changedFiles')?.args).toEqual(['/repo', 'main', HEAD])
  })

  it('gesperrt heißt nur: von jemand anderem als Minimap', async () => {
    const own = await worktreeDetails(
      '/repo',
      WORKTREE,
      sourcesOf(gitWith({ listWorktrees: listing({ locked: true }) })),
      memoryOf()
    )
    const other = await worktreeDetails(
      '/repo',
      WORKTREE,
      sourcesOf(gitWith({ listWorktrees: listing({ locked: true }) })),
      memoryOf({ own: false })
    )
    expect(own).toMatchObject({ ok: true, locked: false })
    expect(other).toMatchObject({ ok: true, locked: true })
  })

  it('fehlt der Ordner, startet kein `status`; Commits und Dateien kommen trotzdem', async () => {
    const cli = gitWith()
    const result = await worktreeDetails('/repo', WORKTREE, sourcesOf(cli, fakeWorktreeFiles(['/repo'])), memoryOf())
    expect(cli.statusCalls).toEqual([])
    expect(result).toMatchObject({ ok: true, uncommitted: null, commits: log!.expected })
  })

  it('was Git nicht lesbar sagt, fehlt einzeln, nie als „keine“', async () => {
    const failed = gitOutput('', 128)
    const cli = gitWith({ commitLog: failed, changedFiles: failed, countCommits: failed, status: failed })
    const result = await worktreeDetails('/repo', WORKTREE, sourcesOf(cli), memoryOf())
    expect(result).toEqual({
      ok: true,
      head: HEAD,
      locked: false,
      ahead: null,
      behind: null,
      commits: null,
      files: null,
      fileCount: 0,
      uncommitted: null
    })
  })

  it('kappt die Dateien und zählt alle', async () => {
    const many = Array.from({ length: 501 }, (_, index) => `f${index}.txt`)
    const stdout =
      many.map((path) => `:000000 100644 0000000 1111111 A\0${path}\0`).join('') +
      many.map((path) => `1\t0\t${path}\0`).join('')
    const result = await worktreeDetails(
      '/repo',
      WORKTREE,
      sourcesOf(gitWith({ changedFiles: gitOutput(stdout) })),
      memoryOf()
    )
    expect(result).toMatchObject({ ok: true, fileCount: 501 })
    expect(result.ok && result.files?.length).toBe(500)
  })

  it('unbekannter Worktree: `unknown`; Git sagt nichts Lesbares: `git`', async () => {
    expect(await worktreeDetails('/repo', '/anderswo', sourcesOf(gitWith()), memoryOf())).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(
      await worktreeDetails('/repo', WORKTREE, sourcesOf(gitWith({ listWorktrees: { reason: 'missing' } })), memoryOf())
    ).toEqual({ ok: false, reason: 'git' })
  })
})

describe('worktreeDetails: der Hauptordner', () => {
  it('nennt nur den Commit und die nicht committeten Dateien, aus `status` im Hauptordner', async () => {
    const cli = gitWith()
    const result = await worktreeDetails('/repo', null, sourcesOf(cli), memoryOf())
    expect(result).toEqual({
      ok: true,
      head: HEAD,
      locked: false,
      ahead: null,
      behind: null,
      commits: null,
      files: null,
      fileCount: 0,
      uncommitted: status!.expected!.files
    })
    expect(cli.statusCalls).toEqual(['/repo'])
    expect(cli.calls).toEqual([])
  })

  it('sagt `status` nichts Lesbares: `git`', async () => {
    const result = await worktreeDetails('/repo', null, sourcesOf(gitWith({ status: gitOutput('', 128) })), memoryOf())
    expect(result).toEqual({ ok: false, reason: 'git' })
  })
})

describe('worktreeFileToOpen: eine Datei des Worktrees mit dem Programm des Systems', () => {
  const files = () => fakeWorktreeFiles('all')
  const open = (file: string, worktreeFiles = files()) =>
    worktreeFileToOpen(WORKTREE, file, { files: worktreeFiles, platform: 'posix' })

  it('öffnet ein Dokument im Worktree', async () => {
    expect(await open('src/karte mit ü.md')).toBe(`${WORKTREE}/src/karte mit ü.md`)
  })

  it('verlässt den Worktree nie, auch nicht über einen Verweis', async () => {
    expect(await open('../anderswo.md')).toBeUndefined()
    const linked = files()
    linked.links[`${WORKTREE}/link.md`] = '/etc/geheim.md'
    expect(await open('link.md', linked)).toBeUndefined()
  })

  it('startet kein Programm: weder über die Endung noch über das Ziel eines Verweises', async () => {
    for (const file of ['start.cmd', 'tool.exe', 'skript.sh', 'verknuepfung.lnk', 'ohne-endung']) {
      expect(await open(file)).toBeUndefined()
    }
    const linked = files()
    linked.links[`${WORKTREE}/harmlos.md`] = `${WORKTREE}/start.cmd`
    expect(await open('harmlos.md', linked)).toBeUndefined()
  })
})

describe('worktreeFileInside: eine Datei des Worktrees für die Vorschau, nur lesend (Ticket 16, Kriterium 6)', () => {
  const files = () => fakeWorktreeFiles('all')
  const inside = (file: string, worktreeFiles = files()) =>
    worktreeFileInside(WORKTREE, file, { files: worktreeFiles, platform: 'posix' })

  it('auch Programmcode: Die Vorschau liest ihn nur, sie startet nichts', async () => {
    for (const file of ['src/main.ts', 'App.vue', 'skript.py', 'start.cmd']) {
      expect(await inside(file)).toBe(`${WORKTREE}/${file}`)
    }
  })

  it('verlässt den Worktree nie, auch nicht über einen Verweis', async () => {
    expect(await inside('../anderswo.ts')).toBeUndefined()
    const linked = files()
    linked.links[`${WORKTREE}/link.ts`] = '/etc/geheim.ts'
    expect(await inside('link.ts', linked)).toBeUndefined()
  })
})
