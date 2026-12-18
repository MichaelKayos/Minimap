import { createHash } from 'node:crypto'
import path from 'node:path'
import { commitLocation } from '@src/main/git/commit-review'
import { expect, it, vi } from 'vitest'
import { createGitActions } from '@src/main/git/git-actions'
import type { GitFiles } from '@src/main/ports/git-files'
import { absolutePath } from '@src/shared/brands'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { fakePtyPort } from '@tests/fakes/pty'

const source = {
  push: { remote: 'origin', target: 'main', endpoint: createHash('sha256').update('origin.git').digest('hex') },
  head: 'a'.repeat(40),
  branch: 'main',
  location: commitLocation({ checkout: '/repo', repository: '/repo/.git' }),
  stamp: '0'.repeat(64)
}
const root = absolutePath('/repo')
const caller = { page: 7, requestId: 1, output: vi.fn(), prompt: vi.fn() }

function setup(files: Partial<GitFiles> = {}) {
  const cli = fakeGitCli()
  const pty = fakePtyPort()
  const spawn = vi.spyOn(pty.port, 'spawn').mockImplementation(() => {
    throw new Error('Nach Abbruch darf kein Prozess starten')
  })
  const actions = createGitActions({
    cli,
    files: {
      kind: async (at) => (at === '/repo/.git' ? 'directory' : undefined),
      readText: async () => undefined,
      ...files
    },
    visible: { pty: pty.port, gitTerminal: async () => ({ file: 'git', args: [], env: {}, name: 'git' }) },
    refresh: vi.fn(),
    platform: 'posix',
    paths: path.posix
  })
  return { cli, actions, spawn, pty }
}

function pause() {
  let resume!: () => void
  const waiting = new Promise<void>((resolve) => {
    resume = resolve
  })
  return { waiting, resume }
}

it('P1-D: Auch aus dem Unterordner ist dieselbe Arbeitskopie bis zum Ende belegt', async () => {
  const { cli, actions } = setup()
  const entered = pause()
  const release = pause()
  const stage = vi.fn(async () => gitOutput(''))
  stage.mockImplementationOnce(async () => {
    entered.resume()
    await release.waiting
    return gitOutput('')
  })
  cli.stage = stage
  const first = actions.run(root, { kind: 'stage', paths: ['a'] }, caller)
  await entered.waiting
  const second = await actions.run(absolutePath('/repo/sub'), { kind: 'stage', paths: ['b'] }, { ...caller, page: 8 })
  release.resume()
  expect(await first).toEqual({ ok: true })
  expect(stage).toHaveBeenCalledTimes(1)
  expect(second).toEqual({ ok: false, reason: 'busy' })
})

it.each(['cancel', 'cancelPage', 'dispose'])(
  'P1-E: %s während der Upstream-Prüfung verhindert den Push',
  async (how) => {
    const { cli, actions, spawn } = setup()
    const entered = pause()
    const release = pause()
    cli.status = async () => {
      entered.resume()
      await release.waiting
      return gitOutput(['# branch.oid abc', '# branch.head main', '# branch.ab +1 -0', ''].join('\0'))
    }
    const pending = actions.run(root, { kind: 'push' }, caller)
    await entered.waiting
    if (how === 'cancel') actions.cancel(caller.page, caller.requestId)
    else if (how === 'cancelPage') actions.cancelPage(caller.page)
    else actions.dispose()
    release.resume()
    const result = await pending
    expect(spawn).not.toHaveBeenCalled()
    expect(result).toEqual({ ok: false, reason: 'cancelled' })
  }
)
const stage = { kind: 'stage' as const, paths: ['a'] }
const next = { ...caller, page: 8 }

it('P1-D: Gemeinsamer Git-Ordner und Alias sind belegt, ein unabhängiges Repository bleibt frei', async () => {
  const { cli, actions } = setup({
    kind: async (at) => (at.endsWith('/.git') ? 'directory' : undefined),
    realPath: async (at) => at.replace('/alias', '/repo'),
    directoryId: async (at) => (at === '/andere/.git' ? '/repo/.git' : at)
  })
  const entered = pause()
  const release = pause()
  cli.stage = async (repo) => {
    if (repo === root) {
      entered.resume()
      await release.waiting
    }
    return gitOutput('')
  }
  const first = actions.run(root, stage, caller)
  await entered.waiting
  for (const name of ['/alias', '/andere']) {
    expect(await actions.run(absolutePath(name), stage, next)).toEqual({ ok: false, reason: 'busy' })
  }
  expect(await actions.run(absolutePath('/frei'), stage, next)).toEqual({ ok: true })
  release.resume()
  expect(await first).toEqual({ ok: true })
})

it('P1-D: Ein Austausch während der Freigabe entwertet den Auftrag', async () => {
  let generation = 1
  const { cli, actions } = setup({
    realPath: async (at) => at,
    directoryId: async (at) => at + generation
  })
  const dispose = vi.fn()
  const result = await actions.run(root, stage, {
    ...caller,
    authorize: async () => {
      generation++
      return { dispose }
    }
  })
  expect(result).toEqual({ ok: false, reason: 'refused' })
  expect(cli.calls).toEqual([])
  expect(dispose).toHaveBeenCalledOnce()
})

it('P1-E: Abbruch vor dem ersten Zugriff sperrt doppelte Anfragen und verhindert stille Änderungen', async () => {
  const release = pause()
  const { cli, actions } = setup({
    kind: async (at) => {
      await release.waiting
      return at.endsWith('/.git') ? 'directory' : undefined
    }
  })
  const first = actions.run(root, stage, caller)
  expect(await actions.run(root, stage, caller)).toMatchObject({ reason: 'busy' })
  actions.cancel(7, 1)
  release.resume()
  expect(await first).toMatchObject({ reason: 'cancelled' })
  actions.dispose()
  expect(await actions.run(root, stage, next)).toMatchObject({ reason: 'cancelled' })
  expect(cli.calls).toEqual([])
})

it('P1-E: Beim Abbruch ein laufendes restore abwarten und dessen Ergebnis erhalten', async () => {
  const { cli, actions } = setup()
  const entered = pause()
  const release = pause()

  cli.restoreFiles = async () => {
    entered.resume()
    await release.waiting
    return gitOutput('')
  }
  const first = actions.run(root, { kind: 'discard', tracked: ['a'], untracked: [] }, caller)
  await entered.waiting
  actions.cancelPage(7)
  expect(await actions.run(root, stage, next)).toMatchObject({ reason: 'busy' })
  release.resume()
  expect(await first).toEqual({ ok: true })
  expect(cli.calls).toEqual([])
})

it.each([0, 143])('P1-E: Erst Exit %i gibt die Sperre frei, bekannter Erfolg bleibt erhalten', async (code) => {
  const { cli, actions, spawn, pty } = setup()
  const entered = pause()
  spawn.mockRestore()
  const start = pty.port.spawn.bind(pty.port)
  pty.port.spawn = (args) => {
    entered.resume()
    return start(args)
  }
  cli.pushConfig = async () => gitOutput('', 1)
  cli.pushUrls = async () => gitOutput('origin.git')
  cli.status = async () => gitOutput('# branch.oid ' + source.head + '\0# branch.head main\0# branch.ab +0 -0\0')
  cli.pushTargets = async () => gitOutput('*\0refs/heads/main\0origin\0refs/heads/main\0origin\n')
  const first = actions.run(root, { kind: 'push', source }, caller)
  await entered.waiting
  actions.cancelPage(7)
  actions.cancel(7, 1)
  actions.input(7, 1, 'spät')
  expect(pty.last().written).toEqual([])
  expect(pty.last().kills).toEqual(['terminate'])
  expect(await actions.run(root, stage, next)).toMatchObject({ reason: 'busy' })
  pty.last().exit({ code, killed: true })
  expect(await first).toEqual(code === 0 ? { ok: true } : { ok: false, reason: 'uncertain' })
  cli.stage = async () => gitOutput('')
  expect(await actions.run(root, stage, next)).toEqual({ ok: true })
})

it.each(['host-lost', 'start-timeout'] as const)('P1-E: %s ohne bestätigtes Ende hält die Sperre', async (kind) => {
  const { actions, spawn, pty } = setup()
  spawn.mockRestore()
  const first = actions.run(root, { kind: 'fetch' }, caller)
  await vi.waitFor(() => expect(pty.spawned).toHaveLength(1))
  pty.last().exit({ kind })
  expect(await first).toMatchObject({ reason: 'uncertain' })
  expect(await actions.run(root, stage, next)).toMatchObject({ reason: 'busy' })
})

it('P1-D: Zwei gleichzeitig freigegebene Fenster können die Sperre nicht beide übernehmen', async () => {
  const { cli, actions } = setup()
  const release = pause()
  const authorized = pause()
  let count = 0
  const dispose = vi.fn()
  const authorize = async () => {
    if (++count === 2) authorized.resume()
    await authorized.waiting
    return { dispose }
  }
  cli.stage = async () => {
    await release.waiting
    return gitOutput('')
  }
  const first = actions.run(root, stage, { ...caller, authorize })
  const second = actions.run(root, stage, { ...next, authorize })
  expect(await Promise.race([first, second])).toMatchObject({ reason: 'busy' })
  release.resume()
  expect(await Promise.all([first, second])).toContainEqual({ ok: true })
  expect(dispose).toHaveBeenCalledTimes(2)
})

it('P1-D: Ein unlesbarer physischer Ordner erhält keine Freigabe', async () => {
  const { cli, actions } = setup({ realPath: async () => undefined, directoryId: async () => undefined })
  expect(await actions.run(root, stage, caller)).toMatchObject({ reason: 'refused' })
  expect(cli.calls).toEqual([])
})

it('P1-E: Nach dem Auflösen des Git-Programms den Checkout erneut prüfen', async () => {
  let revision = 1
  const files = {
    kind: async (at: string) => (at.endsWith('/.git') ? ('directory' as const) : undefined),
    readText: async () => undefined,
    realPath: async (at: string) => at,
    directoryId: async (at: string) => at + revision
  }
  const pty = fakePtyPort()
  const actions = createGitActions({
    cli: fakeGitCli(),
    files,
    visible: {
      pty: pty.port,
      gitTerminal: async () => {
        revision++
        return { file: 'git', args: [], env: {}, name: 'git' }
      }
    },
    refresh: vi.fn(),
    platform: 'posix'
  })
  expect(await actions.run(root, { kind: 'fetch' }, caller)).toMatchObject({ reason: 'refused' })
  expect(pty.spawned).toEqual([])
})
