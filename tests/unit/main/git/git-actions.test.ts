import { createHash } from 'node:crypto'
import path from 'node:path'
import { commitLocation } from '@src/main/git/commit-review'
import { describe, expect, it, vi } from 'vitest'
import { createGitActions, type ActionCaller } from '@src/main/git/git-actions'
import type { GitCli, GitRun } from '@src/main/ports/git-cli'
import type { GitFiles } from '@src/main/ports/git-files'
import { absolutePath } from '@src/shared/brands'
import type { GitAction } from '@src/shared/git/git-actions'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { fakePtyPort } from '@tests/fakes/pty'

const source = {
  push: { remote: 'origin', target: 'main', endpoint: createHash('sha256').update('push').digest('hex') },
  head: 'a'.repeat(40),
  branch: 'main',
  location: commitLocation({ checkout: '/repo', repository: '/repo/.git' }),
  stamp: '0'.repeat(64)
}
const repo = absolutePath('/repo')
const shell = { file: '/usr/bin/git', args: [], env: {}, name: 'git' }

/** `git status --porcelain=v2 --branch -z` mit Upstream, voraus und zurück. */
const status = (ahead: number | null, behind = 0, conflicts = 0): GitRun =>
  gitOutput(
    [
      '# branch.oid ' + source.head,
      '# branch.head main',
      ...(ahead === null ? [] : [`# branch.ab +${ahead} -${behind}`]),
      ...Array.from({ length: conflicts }, (_, index) => `u UU N... 1 2 3 4 a b c f${index}`),
      ''
    ].join('\0')
  )

/** Ein Repo unter `/repo`; `gitFile` macht `.git` zur Datei mit diesem Ziel (Worktree, Submodul). */
function files(gitFile?: string): GitFiles {
  return {
    kind: async (at) => (at === '/repo/.git' ? (gitFile ? 'file' : 'directory') : undefined),
    readText: async () => (gitFile ? `gitdir: ${gitFile}\n` : undefined)
  }
}

function setup(cli: GitCli = fakeGitCli(), gitFiles: GitFiles = files()) {
  const ptys = fakePtyPort({ onKill: (pty) => pty.exit({ code: 143 }) })
  const refresh = vi.fn()
  const actions = createGitActions({
    cli,
    files: gitFiles,
    visible: { pty: ptys.port, gitTerminal: async () => shell, quietMs: 10 },
    refresh,
    platform: 'posix',
    paths: path.posix
  })
  const events: string[] = []
  const caller = (requestId = 1): ActionCaller => ({
    page: 7,
    requestId,
    output: (data) => events.push(data),
    prompt: () => events.push('prompt')
  })
  const run = (action: GitAction, requestId = 1) => actions.run(repo, action, caller(requestId))
  return { actions, ptys, refresh, events, run }
}

/** Bis die PTY eines sichtbaren Laufs gestartet ist. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('Aktionen ohne Terminal', () => {
  it('bindet die Rückfrage im Kontrollzentrum an den angezeigten Ausgangsstand', async () => {
    let state = status(null)
    const cli = fakeGitCli({ status: () => state, editRevision: gitOutput('') })
    cli.guarded = () => cli
    const { actions } = setup(cli)
    const edit = {
      operation: 'branch' as const,
      name: 'neu',
      target: 'b'.repeat(40),
      branch: 'main',
      head: source.head
    }
    const caller = { page: 7, requestId: 1, output: vi.fn(), prompt: vi.fn(), confirm: vi.fn(async () => false) }
    const run = () => actions.run(repo, { kind: 'revision', edit }, caller)
    expect(await run()).toMatchObject({ reason: 'cancelled' })
    expect(caller.confirm).toHaveBeenCalledWith(expect.objectContaining({ body: expect.stringContaining(edit.target) }))
    caller.confirm.mockImplementationOnce(async () => {
      state = gitOutput('# branch.oid ' + edit.target + '\0# branch.head main\0')
      return true
    })
    expect(await run()).toMatchObject({ reason: 'refused' })
    expect(cli.calls).toEqual([])
    state = status(null)
    caller.confirm.mockResolvedValueOnce(true)
    expect(await run()).toEqual({ ok: true })
    expect(cli.calls).toEqual([{ command: 'editRevision', args: ['/repo', edit] }])
  })
  it('Vormerken gelingt und liest den Zustand danach gleich neu', async () => {
    const cli = fakeGitCli({ stage: gitOutput('') })
    const { run, refresh } = setup(cli)
    expect(await run({ kind: 'stage', paths: ['Fix'] })).toEqual({ ok: true })
    expect(cli.calls).toEqual([{ command: 'stage', args: ['/repo', ['Fix']] }])
    expect(refresh).toHaveBeenCalledExactlyOnceWith(repo)
  })

  it('Wechseln mit störenden Änderungen: local-changes mit Git’s Zeile', async () => {
    const cli = fakeGitCli({
      switchBranch: { stdout: '', stderr: 'error: Your local changes would be overwritten\n', exitCode: 1 },
      status: status(0)
    })
    expect(await setup(cli).run({ kind: 'switch', branch: 'side' })).toEqual({
      ok: false,
      reason: 'local-changes',
      gitMessage: 'error: Your local changes would be overwritten'
    })
  })

  it('Stash anwenden mit Konflikt: conflict', async () => {
    const hash = 'a'.repeat(40)
    const parents = 'b'.repeat(40) + ' ' + 'c'.repeat(40)
    const stashList = gitOutput(['stash@{0}', hash, parents, '123', 'A', ''].join('\0'))
    const cli = fakeGitCli({ stashList, stashApply: gitOutput('', 1), status: status(0, 0, 2) })
    expect(await setup(cli).run({ kind: 'stash-apply', index: 0, hash })).toMatchObject({
      ok: false,
      reason: 'conflict'
    })
  })

  it('branch -d auf einem nicht zusammengeführten Branch: not-merged', async () => {
    const cli = fakeGitCli({ deleteLocalBranch: gitOutput('', 1), isMerged: gitOutput('', 1), status: status(0) })
    expect(await setup(cli).run({ kind: 'delete-branch', branch: 'side' })).toMatchObject({ reason: 'not-merged' })
    expect(cli.calls.at(-1)).toEqual({ command: 'isMerged', args: ['/repo', 'side', 'HEAD'] })
  })

  it('branch -d aus anderem Grund bleibt failed', async () => {
    const cli = fakeGitCli({ deleteLocalBranch: gitOutput('', 1), isMerged: gitOutput('', 0), status: status(0) })
    expect(await setup(cli).run({ kind: 'delete-branch', branch: 'main' })).toMatchObject({ reason: 'failed' })
  })

  it('Gründe des Ports: refused und missing bleiben, nach timeout bleibt die Wirkung ungewiss', async () => {
    const refused = setup(fakeGitCli({ stage: { reason: 'refused' } }))
    expect(await refused.run({ kind: 'stage', paths: ['../x'] })).toEqual({ ok: false, reason: 'refused' })
    expect(await setup().run({ kind: 'stage', paths: ['m'] })).toEqual({ ok: false, reason: 'missing' })
    const slow = setup(fakeGitCli({ stage: { reason: 'timeout' } }))
    expect(await slow.run({ kind: 'stage', paths: ['m'] })).toEqual({ ok: false, reason: 'uncertain' })
    expect(await slow.run({ kind: 'stage', paths: ['m'] })).toEqual({ ok: false, reason: 'busy' })
  })
})

describe('Verwerfen (I5)', () => {
  it.each([{ tracked: [] }, { tracked: ['a.ts'] }])(
    'verweigert neue Dateien vor jedem Schreibzugriff (verfolgt: $tracked)',
    async ({ tracked }) => {
      const cli = fakeGitCli({ restoreFiles: gitOutput('') })
      expect(await setup(cli).run({ kind: 'discard', tracked, untracked: ['neu.txt'] })).toEqual({
        ok: false,
        reason: 'refused'
      })
      expect(cli.calls).toEqual([])
    }
  )

  it('stellt ausschließlich die einzeln gewählten verfolgten Dateien wieder her', async () => {
    const cli = fakeGitCli({ restoreFiles: gitOutput('') })
    expect(await setup(cli).run({ kind: 'discard', tracked: ['a.ts'], untracked: [] })).toEqual({ ok: true })
    expect(cli.calls).toEqual([{ command: 'restoreFiles', args: ['/repo', ['a.ts']] }])
  })
  it('ohne Dateien: refused', async () => {
    expect(await setup().run({ kind: 'discard', tracked: [], untracked: [] })).toMatchObject({ reason: 'refused' })
  })
})

describe('nur im Hauptordner (I12)', () => {
  it('in einem Worktree: worktree, ohne git zu starten', async () => {
    const cli = fakeGitCli({ stage: gitOutput('') })
    const { run } = setup(cli, files('/main/.git/worktrees/feature'))
    expect(await run({ kind: 'stage', paths: ['m'] })).toEqual({ ok: false, reason: 'worktree' })
    expect(cli.calls).toEqual([])
  })

  it('ein Submodul zählt als Hauptordner', async () => {
    const cli = fakeGitCli({ stage: gitOutput('') })
    expect(await setup(cli, files('/main/.git/modules/sub')).run({ kind: 'stage', paths: ['m'] })).toEqual({
      ok: true
    })
  })

  it('ohne Repo: missing', async () => {
    const none: GitFiles = { kind: async () => undefined, readText: async () => undefined }
    expect(await setup(fakeGitCli(), none).run({ kind: 'stage', paths: ['m'] })).toMatchObject({
      reason: 'missing'
    })
  })
})

describe('eine schreibende Aktion je Ordner', () => {
  it('eine zweite während der ersten: busy; danach wieder frei', async () => {
    let finish!: (run: GitRun) => void
    const cli = fakeGitCli({ status: status(0) })
    cli.stage = () => new Promise((resolve) => (finish = resolve))
    const { run, refresh } = setup(cli)
    const first = run({ kind: 'stage', paths: ['m'] })
    await tick()
    expect(await run({ kind: 'stage', paths: ['a'] }, 2)).toEqual({ ok: false, reason: 'busy' })
    expect(refresh).not.toHaveBeenCalled()
    finish(gitOutput(''))
    expect(await first).toEqual({ ok: true })
    cli.stage = async () => gitOutput('')
    expect(await run({ kind: 'stage', paths: ['n'] }, 3)).toEqual({ ok: true })
  })
})

describe('Fetch, Pull und Push sichtbar (I6)', () => {
  it('holt nur konfigurierte Remotes und vervollständigt den flachen Klon über das sichtbare Terminal', async () => {
    const cli = fakeGitCli({ pushRemotes: gitOutput('fork\thttps://example.invalid/project (fetch)\n') })
    const { run, ptys } = setup(cli)
    const unknown = await run({ kind: 'fetch', source: { remote: 'missing', unshallow: false } })
    expect(unknown.ok).toBe(false)
    expect(ptys.spawned).toHaveLength(0)
    const pending = run({ kind: 'fetch', source: { remote: 'fork', unshallow: true } })
    await tick()
    expect(ptys.last().request.args).toEqual(['fetch', '--unshallow', '--', 'fork'])
    ptys.last().exit({ code: 0 })
    expect(await pending).toEqual({ ok: true })
  })
  it('Pull nur vorspulen, auseinandergelaufen: diverged', async () => {
    const cli = fakeGitCli({ status: status(1, 1) })
    const { run, ptys } = setup(cli)
    const pulled = run({ kind: 'pull', mode: 'ff-only' })
    await tick()
    expect(ptys.last().request.args).toEqual(['pull', '--ff-only'])
    ptys.last().exit({ code: 128 })
    expect(await pulled).toMatchObject({ ok: false, reason: 'diverged' })
  })

  it('Push ohne Upstream: no-upstream, ohne Terminal', async () => {
    const { run, ptys } = setup(fakeGitCli({ status: status(null) }))
    expect(await run({ kind: 'push' })).toEqual({ ok: false, reason: 'no-upstream' })
    expect(ptys.spawned).toEqual([])
  })

  it('Push abgewiesen: rejected mit der letzten Zeile', async () => {
    const { run, ptys } = setup(
      fakeGitCli({
        status: status(1, 1),
        pushConfig: gitOutput('', 1),
        pushUrls: (_repo, _remote, write) => gitOutput(write ? 'push' : 'fetch'),
        pushTargets: gitOutput('*\0refs/heads/main\0origin\0refs/heads/main\0origin\n')
      })
    )
    const pushed = run({ kind: 'push', source })
    await tick()
    ptys.last().output('!\trefs/heads/main:refs/heads/main\t[rejected] (fetch first)\r\nDone\r\nerror: failed\r\n')
    ptys.last().exit({ code: 1 })
    expect(await pushed).toEqual({ ok: false, reason: 'rejected', gitMessage: 'error: failed' })
  })

  it('überträgt nur einen bestätigten Vorfahren an das bestehende Ziel und eskaliert nie auf Force', async () => {
    const through = 'b'.repeat(40)
    const cli = fakeGitCli({
      status: status(2),
      pushConfig: gitOutput('', 1),
      pushUrls: () => gitOutput('push'),
      pushTargets: gitOutput('*\0refs/heads/main\0origin\0refs/heads/main\0origin\n'),
      containsCommit: (_repo, ancestor, head) => gitOutput('', ancestor === through && head === source.head ? 0 : 1)
    })
    const { actions, ptys } = setup(cli)
    const caller = { page: 7, requestId: 1, output: vi.fn(), prompt: vi.fn(), confirm: vi.fn(async () => true) }
    expect(await actions.run(repo, { kind: 'push', source, through: 'c'.repeat(40) }, caller)).toMatchObject({
      reason: 'refused'
    })
    expect(caller.confirm).not.toHaveBeenCalled()
    caller.confirm.mockResolvedValueOnce(false)
    expect(await actions.run(repo, { kind: 'push', source, through }, caller)).toMatchObject({ reason: 'cancelled' })
    expect(ptys.spawned).toHaveLength(0)
    const pending = actions.run(repo, { kind: 'push', source, through }, caller)
    await tick()
    expect(caller.confirm).toHaveBeenCalledWith(expect.objectContaining({ body: expect.stringContaining(through) }))
    expect(ptys.last().request.args.slice(-2)).toEqual(['origin', through + ':refs/heads/main'])
    ptys.last().output('!\trefs/heads/main:refs/heads/main\t[rejected] (fetch first)\r\nDone\r\nerror: failed\r\n')
    ptys.last().exit({ code: 1 })
    expect(await pending).toMatchObject({ reason: 'rejected' })
    expect(ptys.spawned).toHaveLength(1)
  })

  it('Abfrage, Eingabe und Abbrechen erreichen den Lauf dieses Fensters', async () => {
    const { actions, run, ptys, events } = setup(fakeGitCli({ status: status(0) }))
    const fetched = run({ kind: 'fetch' }, 4)
    await tick()
    ptys.last().output("Password for 'https://a@b': ")
    actions.input(7, 4, 'geheim\r')
    actions.input(8, 4, 'fremd')
    actions.resize(7, 4, 80, 24)
    expect(ptys.last().written).toEqual(['geheim\r'])
    expect(ptys.last().resized).toEqual([[80, 24]])
    expect(events).toContain('prompt')
    actions.cancel(7, 4)
    expect(await fetched).toEqual({ ok: false, reason: 'cancelled' })
  })

  it('ein unsicherer Name für den ersten Push startet nichts', async () => {
    const { run, ptys } = setup(fakeGitCli({ status: status(null) }))
    expect(await run({ kind: 'push-upstream', remote: 'origin', branch: '-x' })).toEqual({
      ok: false,
      reason: 'refused'
    })
    expect(ptys.spawned).toEqual([])
  })

  it('cancelPage bricht laufende Aktionen dieses Fensters ab und gibt busy wieder frei', async () => {
    const { actions, run, ptys } = setup(fakeGitCli({ status: status(0) }))
    const fetched = run({ kind: 'fetch' }, 10)
    await tick()
    actions.cancelPage(99)
    expect(ptys.last().kills).toEqual([])
    actions.cancelPage(7)
    expect(await fetched).toEqual({ ok: false, reason: 'cancelled' })
    const second = run({ kind: 'fetch' }, 11)
    await tick()
    ptys.last().exit({ code: 0 })
    expect(await second).toEqual({ ok: true })
  })

  it('dispose bricht alle laufenden sichtbaren Aktionen ab', async () => {
    const { actions, run } = setup(fakeGitCli({ status: status(0) }))
    const fetched = run({ kind: 'fetch' }, 12)
    await tick()
    actions.dispose()
    expect(await fetched).toEqual({ ok: false, reason: 'cancelled' })
  })
})
