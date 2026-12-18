import { it, expect, vi } from 'vitest'
import { join } from 'node:path'
import { readFile, writeFile, stat } from 'node:fs/promises'
import { readWorkingState, readBranches } from '@src/main/git/git-bar'
import { setup, slow } from './git-panel-fixture'

const waiting =
  'echo bereit > bereit\ni=0; while test "$i" -lt 60; do i=$((i+1)); test -e weiter && exit 0; sleep 1; done\nexit 1'
async function started(dir: string) {
  await vi.waitFor(async () => expect(await readFile(join(dir, 'bereit'), 'utf8')).toContain('bereit'), {
    timeout: 30000,
    interval: 100
  })
}

it('D30 bewahrt bei Unterbrechung im post-commit den Hook-Index und erkennt die neue Spitze', slow, async (ctx) => {
  const { start, run, git, hook, cwd, stage, pty } = await setup(ctx)
  await start()
  await hook('pre-commit', 'echo Zusatz > a\ngit add a')
  await hook('post-commit', waiting)
  const job = run({ kind: 'commit', manual: true, message: 'Zwei', review: await stage('vorher') })
  try {
    await started(cwd)
    pty.last().exit({ code: 143, signal: 15 })
    const head = await git('rev-parse', 'HEAD')
    expect(await job).toMatchObject({ reason: 'index-recovery', changed: head })
    expect(await git('show', 'HEAD:a')).toBe('Zusatz')
    expect((await stat(join(cwd, '.git', 'index.lock'))).size).toBeGreaterThan(0)
    expect(await run({ kind: 'fetch' })).toMatchObject({ reason: 'busy' })
  } finally {
    await writeFile(join(cwd, 'weiter'), '')
  }
})

it('D31 löst Push-Modi und mehrere Zielnamen auf und schickt nur den gewählten Branch', slow, async (ctx) => {
  const { start, git, run, remote, review } = await setup(ctx)
  const first = await start()
  await git('config', 'push.default', 'nothing')
  expect((await review()).chooseRemote).toBe(true)
  await git('push', '-u', 'origin', 'main:stable')
  await git('commit', '--allow-empty', '-qm', 'Zwei')
  for (const mode of ['nothing', 'simple']) {
    await git('config', 'push.default', mode)
    const source = await review()
    expect(source.push?.choices).toEqual(['main', 'stable'])
    expect(await run({ kind: 'push', source })).toMatchObject({ reason: 'refused' })
  }
  await git('config', 'push.default', 'upstream')
  expect((await review()).push?.target).toBe('stable')
  await git('config', 'push.default', 'current')
  const current = await review()
  expect(current.push?.target).toBe('main')
  expect(await run({ kind: 'push', source: current })).toEqual({ ok: true })
  expect(await remote('rev-parse', 'stable')).toBe(first)
  await git('config', '--add', 'remote.origin.push', 'refs/heads/main:refs/heads/one')
  await git('config', '--add', 'remote.origin.push', 'refs/heads/main:refs/heads/two')
  const source = await review()
  expect(source.push?.choices).toEqual(['one', 'two'])
  expect(await run({ kind: 'push', source: current })).toMatchObject({ reason: 'refused' })
  const chosen = { ...source, push: { ...source.push!, target: 'two' } }
  expect(await run({ kind: 'push', source: chosen })).toEqual({ ok: true })
  expect(await remote('branch', '--list', 'one')).toBe('')
  expect(await remote('rev-parse', 'two')).toBe(source.head)
})

it('D32 ein erfolgreicher Push auf B lässt die Prüfung für A und dessen Nachfolger offen', slow, async (ctx) => {
  const { start, git, run, hook, stage, review, confirm, remote } = await setup(ctx)
  const base = await start()
  await git('branch', 'b')
  await git('push', '-u', 'origin', 'main', 'b')
  await hook('commit-msg', 'echo Zusatz >> "$1"')
  async function changed(text: string) {
    const result = await run({ kind: 'commit', manual: true, message: text, review: await stage(text) })
    expect(result).toMatchObject({ reason: 'changed-commit' })
    return git('rev-parse', 'HEAD')
  }
  const a = await changed('Zweig A')
  await git('switch', 'b')
  const b = await changed('B')
  confirm.mockResolvedValueOnce(true)
  expect(await run({ kind: 'push', source: await review() })).toEqual({ ok: true })
  expect(confirm).toHaveBeenCalledTimes(1)
  expect(confirm.mock.calls[0]![0].body).toContain(b)
  await git('switch', 'main')
  const next = await changed('Folge')
  const source = await review()
  confirm.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
  expect(await run({ kind: 'push', source })).toMatchObject({ reason: 'cancelled' })
  expect(confirm.mock.calls[1]![0].body).toContain(a)
  expect(confirm.mock.calls[2]![0].body).toContain(next)
  expect(await remote('rev-parse', 'main')).toBe(base)
  confirm.mockResolvedValue(true)
  expect(await run({ kind: 'push', source })).toEqual({ ok: true })
  expect(confirm).toHaveBeenCalledTimes(5)
  expect(await remote('rev-parse', 'main')).toBe(next)
})

it('D33 schützt HEAD bei verlorenem Terminal auch während der Empfänger noch läuft', slow, async (ctx) => {
  const { start, git, remote, hook, run, confirm, pty, cwd, bare, sources } = await setup(ctx)
  await start()
  await git('branch', 'side')
  await git('push', 'origin', 'main', 'side')
  await hook('pre-receive', waiting)
  const refs = await readBranches(cwd, sources)
  const row = refs.ok && refs.remote.find((r) => r.name === 'side')
  if (!row || !row.proof || !row.tip) throw Error('Ziel fehlt')
  confirm.mockResolvedValue(true)
  const job = run({ kind: 'delete-remote-branch', branch: 'side', remote: 'origin', proof: row.proof, tip: row.tip })
  try {
    await started(bare)
    pty.last().exit({ kind: 'host-lost' })
    expect(await job).toMatchObject({ reason: 'remote-recovery' })
    await expect(remote('symbolic-ref', 'HEAD', 'refs/heads/side')).rejects.toThrow()
    expect(await remote('symbolic-ref', 'HEAD')).toBe('refs/heads/main')
  } finally {
    await writeFile(join(bare, 'weiter'), '')
  }
  await vi.waitFor(async () => expect(await remote('branch', '--list', 'side')).toBe(''), { timeout: 20000 })
  expect((await stat(join(bare, 'HEAD.lock'))).isFile()).toBe(true)
})

it('D34 bietet den Browser für GitHub an, keine Freigabe zur direkten Löschung', slow, async (ctx) => {
  const { start, git, cwd, sources } = await setup(ctx)
  await start()

  await git('remote', 'set-url', 'origin', 'git@github.com:org/demo.git')
  const refs = await readBranches(cwd, sources)
  expect(refs).toMatchObject({ ok: true, manager: { host: 'GitHub', url: 'https://github.com/org/demo/branches' } })
  expect(refs.ok && refs.remote[0]?.proof).toBeUndefined()
})

it(
  'D31 prüft eingebundene Remotes, HEAD, Mehrfachziele und konkurrierendes Tracking vor dem ersten Push',
  slow,
  async (ctx) => {
    const { start, review, git, run, remote, dir, bare } = await setup(ctx)
    await start()
    await git('remote', 'remove', 'origin')
    const config = join(dir, 'extra')
    await git('config', '--file', config, 'remote.origin.url', bare)
    await git('config', '--file', config, 'remote.origin.fetch', '+refs/heads/*:refs/remotes/origin/*')
    await git('config', 'include.path', config)
    await git('config', 'remote.origin.push', 'HEAD')
    expect((await review()).firstTargets).toEqual([{ remote: 'origin', targets: ['main'] }])
    await git('config', '--add', 'remote.origin.push', 'main:stable')
    const source = await review()
    expect(source.firstTargets).toEqual([{ remote: 'origin', targets: ['main', 'stable'] }])
    const action = { kind: 'push-upstream', branch: 'main', remote: 'origin', source } as const
    expect(await run(action)).toMatchObject({ reason: 'refused' })
    const chosen = { ...action, source: { ...source, firstTarget: 'stable' } }
    await git('config', 'branch.main.remote', 'origin')
    await git('config', 'branch.main.merge', 'refs/heads/another')
    expect(await run(chosen)).toMatchObject({ reason: 'refused' })
    expect(await remote('branch', '--list')).toBe('')
    await git('branch', '--unset-upstream')
    expect(await run(chosen)).toEqual({ ok: true })
    expect(await remote('branch', '--list', 'main')).toBe('')
    expect(await git('config', 'branch.main.merge')).toBe('refs/heads/stable')
  }
)

it('liest bei einem externen Merge die tatsächliche erste Zeile statt des Upstream-Namens', slow, async (ctx) => {
  const { start, git, cwd, sources } = await setup(ctx)
  await start()
  await git('switch', '-c', 'seite')
  await writeFile(join(cwd, 'a'), 'Seite')
  await git('commit', '-qam', 'Seite')
  await git('switch', 'main')
  await writeFile(join(cwd, 'a'), 'Lokal')
  await git('commit', '-qam', 'Lokal')
  await expect(git('merge', 'seite', '-m', 'Zwei Zweige')).rejects.toThrow()
  expect(await readWorkingState(cwd, sources)).toMatchObject({ ok: true, mergeSubject: 'Zwei Zweige' })
})
