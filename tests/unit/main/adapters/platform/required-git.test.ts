import { expect, it, vi } from 'vitest'
import { platform } from '@src/main/adapters/platform'
import { gitRunner } from '@src/main/adapters/platform/git-launch'
import { withRequiredGit } from '@src/main/adapters/platform/required-git'
import { gitOutput } from '@tests/fakes/git-cli'

function fixture() {
  const find = vi.fn<() => string | undefined>(() => '/bin/git')
  const run = vi.fn(async (_file: string, args: readonly string[]) =>
    gitOutput(args[0] === '--version' ? 'git version 2.45.0.windows.1\n' : 'OK')
  )
  const terminal = vi.fn(async () => ({ file: '/bin/git', env: {}, args: [], name: 'git' }))
  const host = withRequiredGit({ ...platform, runGit: gitRunner(find, run), gitTerminal: terminal })
  return { host, find, run, terminal, check: host.gitSupport!.check, ready: host.gitSupport!.ready }
}

it('prüft einmal je Installation und meldet das tatsächlich genutzte Programm ohne Umgebung', async () => {
  const { host, run, ready, check } = fixture()
  expect(ready()).toBe(false)
  const [first, second] = await Promise.all([check(), check()])
  expect(first).toEqual({ state: 'ready', file: '/bin/git', version: '2.45.0.windows.1' })
  expect(second).toEqual(first)
  expect(ready()).toBe(true)
  expect(await host.gitTerminal()).toHaveProperty('file', '/bin/git')
  expect(await host.runGit(['status'], { timeoutMs: 1000 })).toHaveProperty('stdout', 'OK')
  expect(run.mock.calls.map(([file, args]) => [file, args])).toEqual([
    ['/bin/git', ['--version']],
    ['/bin/git', ['status']]
  ])
})

it('sperrt zu altes Git auch im Terminal und sucht nach der Aktualisierung erneut', async () => {
  const { host, find, run, check, ready, terminal } = fixture()
  run.mockResolvedValueOnce(gitOutput('git version 2.44.9'))
  expect(await check()).toEqual({ state: 'too-old', file: '/bin/git', version: '2.44.9' })
  expect(await host.runGit(['switch', 'test'], { timeoutMs: 100 })).toEqual({ reason: 'missing' })
  expect(await host.gitTerminal()).toBeUndefined()
  expect(terminal).not.toHaveBeenCalled()
  expect(run).toHaveBeenCalledOnce()
  expect(ready()).toBe(false)
  expect((await check(true)).state).toBe('ready')
  expect(find).toHaveBeenCalledTimes(2)
  expect(ready()).toBe(true)
})

it('unterscheidet fehlendes Git, unlesbare Ausgabe und einen anderen Suchpfad im Terminal', async () => {
  const { host, find, run, check, terminal, ready } = fixture()
  find.mockReturnValueOnce(undefined)
  expect(await check()).toEqual({ state: 'missing', file: null, version: null })
  run.mockResolvedValueOnce(gitOutput('kein Programm'))
  expect((await check(true)).state).toBe('unusable')
  await check(true)
  terminal.mockResolvedValueOnce({ file: '/other/git', env: {}, args: [], name: 'git' })
  expect(await host.gitTerminal()).toBeUndefined()
  expect(ready()).toBe(false)
})

it('ein später Abschluss der alten Prüfung erteilt keine neue Freigabe', async () => {
  const { check, run, ready } = fixture()
  let release!: () => void
  run.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = () => resolve(gitOutput('git version 2.48.1'))
      })
  )
  const first = check()
  const secondWindow = check()
  await vi.waitFor(() => expect(run).toHaveBeenCalledOnce())
  run.mockResolvedValueOnce(gitOutput('git version 2.44.0'))
  await check(true)
  release()
  expect((await first).state).toBe('too-old')
  expect((await secondWindow).state).toBe('too-old')
  expect(ready()).toBe(false)
  expect((await check()).state).toBe('too-old')
})

it('meldet den Verlust und die Wiederherstellung an alle noch offenen Fenster', async () => {
  const { host, check, terminal, ready } = fixture()
  const one = vi.fn()
  const two = vi.fn()
  const listener = host.gitSupport!.onChange!(one)
  host.gitSupport!.onChange!(two)
  await check()
  terminal.mockResolvedValueOnce({ file: '/other/git', env: {}, args: [], name: 'git' })
  await host.gitTerminal()
  expect(one).toHaveBeenCalledWith({ state: 'missing', version: null, file: null })
  listener.dispose()
  const again = check(true)
  expect(ready()).toBe(false)
  await again
  expect(one).toHaveBeenCalledOnce()
  expect(two).toHaveBeenCalledTimes(2)
  expect(two).toHaveBeenLastCalledWith(expect.objectContaining({ state: 'ready' }))
})
