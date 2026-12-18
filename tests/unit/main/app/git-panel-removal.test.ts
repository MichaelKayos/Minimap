import { constants } from 'node:fs'
import { copyFile, readFile, writeFile, rename, mkdir, symlink, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it, type TestContext } from 'vitest'
import { readBranches, readStashes } from '@src/main/git/git-bar'
import { setup, slow } from './git-panel-fixture'

async function changed(ctx: TestContext) {
  const repo = await setup(ctx)
  await repo.start()
  const a = join(repo.cwd, 'a')
  const b = join(repo.cwd, 'b')
  await writeFile(a, 'B\n')
  await writeFile(b, 'neu')
  const selection = { tracked: ['a'], untracked: ['b'] }
  const proof = await repo.actions.previewDiscard(repo.cwd, selection)
  if (!proof) throw Error('Keine Vorschau')
  return { ...repo, a, b, discard: () => repo.run({ kind: 'discard', ...selection, proof }) }
}

it('birgt die neue Datei, stellt aus dem Index wieder her und erlaubt die Rückholung', slow, async (ctx) => {
  const { discard, a, b } = await changed(ctx)
  const result = await discard()
  expect(result).toMatchObject({ ok: true, discard: { saved: ['b'], restored: ['a'], remaining: [] } })
  expect(await readFile(a, 'utf8')).toBe('A\n')
  await copyFile(join(result.discard!.folder, 'b'), b, constants.COPYFILE_EXCL)
  expect(await readFile(b, 'utf8')).toBe('neu')
})

it('nennt nach abgebrochenem Restore jede Datei und verweigert Wiederholung', slow, async (ctx) => {
  const { discard, sources, a } = await changed(ctx)
  sources.cli.restoreFiles = async () => ({ reason: 'refused' })
  sources.cli.guarded = () => sources.cli
  expect(await discard()).toMatchObject({
    ok: false,
    reason: 'partial',
    discard: { saved: ['b'], restored: [], remaining: ['a'] }
  })
  expect(await readFile(a, 'utf8')).toBe('B\n')
  expect(await discard()).toMatchObject({ ok: false, reason: 'refused' })
})

it('schont bei Austausch durch Ordner, Verknüpfung oder geänderte Datei die gesamte Auswahl', slow, async (ctx) => {
  const { discard, a, b, dir } = await changed(ctx)
  await rename(b, b + '.alt')
  await mkdir(b)
  await writeFile(join(b, 'fremd'), 'bleibt')
  expect(await discard()).toMatchObject({ reason: 'refused' })
  expect(await readFile(join(b, 'fremd'), 'utf8')).toBe('bleibt')
  const outside = join(dir, 'anderer')
  await rename(b, outside)
  await symlink(outside, b, 'junction')
  expect(await discard()).toMatchObject({ reason: 'refused' })
  expect(await readFile(join(outside, 'fremd'), 'utf8')).toBe('bleibt')
  await rm(b)
  await writeFile(b, 'anders')
  expect(await discard()).toMatchObject({ reason: 'refused' })
  expect(await readFile(a, 'utf8')).toBe('B\n')
})

async function stashed(ctx: TestContext) {
  const repo = await setup(ctx)
  const { git, cwd, sources } = repo
  await repo.start()
  const file = join(cwd, 'a')
  await writeFile(file, 'B\n')
  await git('stash', 'push', '-m', 'gleich')
  const items = async () => {
    const result = await readStashes(cwd, sources)
    if (!result.ok) throw Error('Stash fehlt')
    return result.stashes.map(({ index, hash, proof }) => ({ index, hash, proof: proof! }))
  }
  const selected = (await items())[0]!
  return { ...repo, file, items, selected }
}

it('wendet genau einmal an und entfernt den gewählten Stash', slow, async (ctx) => {
  const { run, selected, file, items } = await stashed(ctx)
  expect(await run({ kind: 'stash-pop', ...selected })).toEqual({ ok: true })
  expect(await readFile(file, 'utf8')).toBe('B\n')
  expect(await items()).toEqual([])
})

it('behält den Stash bei Konflikt', slow, async (ctx) => {
  const { run, git, selected, file, items } = await stashed(ctx)
  await writeFile(file, 'C\n')
  await git('commit', '-qam', 'anders')
  expect(await run({ kind: 'stash-pop', ...selected })).toMatchObject({ reason: 'conflict' })
  expect(await items()).toEqual([selected])
})

it('behält nach Anwendung beide Stashes bei einer neuen Position', slow, async (ctx) => {
  const { run, git, selected, file, items, sources } = await stashed(ctx)
  const apply = sources.cli.stashApply
  sources.cli.guarded = () => sources.cli
  sources.cli.stashApply = async (...args) => {
    const result = await apply(...args)
    await git('stash', 'store', '-m', 'gleich', await git('stash', 'create', 'anderer'))
    return result
  }
  expect(await run({ kind: 'stash-pop', ...selected })).toMatchObject({ reason: 'applied-kept' })
  expect(await readFile(file, 'utf8')).toBe('B\n')
  expect(await items()).toHaveLength(2)
})

it(
  'verweigert nach Verschiebung auch bei gleicher ID und entfernt nur die neu bestätigte Position',
  slow,
  async (ctx) => {
    const { run, git, confirm, selected, items, file } = await stashed(ctx)
    confirm.mockImplementationOnce(async () => {
      await writeFile(file, 'dritter')
      await git('stash', 'push', '-m', 'gleich')
      await git('stash', 'store', '-m', 'gleich', selected.hash)
      return true
    })
    expect(await run({ kind: 'stash-drop', ...selected })).toMatchObject({ reason: 'refused' })
    expect(await items()).toHaveLength(3)
    confirm.mockResolvedValue(true)
    expect(await run({ kind: 'stash-drop', ...(await items())[2]! })).toEqual({ ok: true })
    expect(await items()).toHaveLength(2)
  }
)

async function published(ctx: TestContext) {
  const repo = await setup(ctx)
  await repo.start()
  await repo.git('branch', 'side')
  await repo.git('push', 'origin', 'main', 'side')
  const result = await readBranches(repo.cwd, repo.sources)
  if (!result.ok) throw Error('Branches fehlen')
  expect(result.remote.find((row) => row.name === 'main')?.proof).toBeUndefined()
  const row = result.remote.find((r) => r.name === 'side')
  if (!row?.tip || !row.proof) throw Error('Ziel fehlt')
  const action = {
    kind: 'delete-remote-branch',
    remote: 'origin',
    branch: 'side',
    tip: row.tip,
    proof: row.proof
  } as const
  return { ...repo, remove: () => repo.run(action) }
}

it('löscht nur den bestätigten Nebenbranch und gibt HEAD wieder frei', slow, async (ctx) => {
  const { remove, git, remote, confirm, hook, bare } = await published(ctx)
  await hook('pre-receive', 'git symbolic-ref HEAD refs/heads/side && exit 1\necho blockiert > probe')
  expect(await remove()).toMatchObject({ reason: 'cancelled' })
  confirm.mockResolvedValue(true)
  expect(await remove()).toEqual({ ok: true })
  expect((await readFile(join(bare, 'probe'), 'utf8')).trim()).toBe('blockiert')
  expect(await remote('symbolic-ref', 'HEAD')).toBe('refs/heads/main')
  expect(await remote('branch', '--list', 'side')).toBe('')
  expect(await git('branch', '--list', 'side')).toBe('side')
  await remote('symbolic-ref', 'HEAD', 'refs/heads/main')
})

it('schützt geänderten Standard, andere Adresse und vorgerückte Spitze', slow, async (ctx) => {
  const { remove, git, remote, confirm, dir } = await published(ctx)
  confirm.mockImplementationOnce(async () => {
    await remote('symbolic-ref', 'HEAD', 'refs/heads/side')
    return true
  })
  expect(await remove()).toMatchObject({ reason: 'refused' })
  await remote('symbolic-ref', 'HEAD', 'refs/heads/main')
  confirm.mockImplementationOnce(async () => {
    await git('remote', 'set-url', '--push', 'origin', dir)
    return true
  })
  expect(await remove()).toMatchObject({ reason: 'refused' })
  await git('config', '--unset', 'remote.origin.pushurl')
  await git('commit', '--allow-empty', '-qm', 'neu')
  const tip = await git('rev-parse', 'HEAD')
  await git('push', join(dir, 'remote.git'), 'HEAD:side')
  confirm.mockResolvedValue(true)
  expect(await remove()).toMatchObject({ ok: false })
  expect(await remote('rev-parse', 'side')).toBe(tip)
})

it('D33 meldet eine bereits erfolgte Löschung getrennt von einer fremden Sperre', slow, async (ctx) => {
  const { remove, remote, confirm, sources, bare } = await published(ctx)
  const original = sources.files.bareHead!
  sources.files.bareHead = async (url, lock) => {
    const head = await original(url, lock)
    if (!lock || !head) return head
    return {
      ...head,
      async release(keep) {
        await rename(join(bare, 'HEAD.lock'), join(bare, 'frueher'))
        await writeFile(join(bare, 'HEAD.lock'), 'fremd')
        return head.release(keep)
      }
    }
  }
  confirm.mockResolvedValue(true)
  expect(await remove()).toMatchObject({ reason: 'deleted-locked' })
  expect(await remote('branch', '--list', 'side')).toBe('')
  expect(await readFile(join(bare, 'HEAD.lock'), 'utf8')).toBe('fremd')
})

it('D33 verweigert ohne eigene Sperre unmittelbar vor dem Start', slow, async (ctx) => {
  const { remove, remote, confirm, sources, bare, pty } = await published(ctx)
  const original = sources.files.bareHead!
  sources.files.bareHead = async (url, lock) => {
    const head = await original(url, lock)
    if (lock && head) await rename(join(bare, 'HEAD.lock'), join(bare, 'verschoben'))
    return head
  }
  confirm.mockResolvedValue(true)
  expect(await remove()).toMatchObject({ reason: 'remote-recovery' })
  expect(pty.spawned).toHaveLength(0)
  expect(await remote('branch', '--list', 'side')).toBe('side')
})
