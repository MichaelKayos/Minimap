import { describe, it, expect } from 'vitest'
import { writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { realGitRepo } from './real-git'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { readInspection, readWorkingState, type GitBarSources } from '@src/main/git/git-bar'
import { matchesPlan, validOrder, type RebasePlan, type RebaseRow } from '@src/shared/git/rebase-plan'
import { createGitActions } from '@src/main/git/git-actions'
import { sendTag } from '@src/main/git/administration'
import type { PanelRun } from '@src/main/git/panel-run'
import { fakePtyPort } from '@tests/fakes/pty'
import { absolutePath } from '@src/shared/brands'
import type { GitAction } from '@src/shared/git/git-actions'
async function example() {
  const { repo, cli, git } = await realGitRepo()
  await git('config', 'user.name', 'Ada')
  await git('config', 'user.email', 'ada@example.invalid')
  await git('config', 'core.autocrlf', 'false')
  await git('config', 'commit.gpgSign', 'false')
  const tip = async () => (await git('rev-parse', 'HEAD')).trim()
  async function commit(name: string) {
    await writeFile(join(repo, name), name + '\n')
    await git('add', name)
    await git('commit', '-m', name)
    return tip()
  }
  const base = await commit('base')
  const rows: RebaseRow[] = []
  for (const name of ['eins', 'zwei', 'drei']) rows.push({ hash: await commit(name), step: 'pick', message: '' })
  const head = await tip()
  const plan: RebasePlan = { mode: 'plan', branch: 'main', head, base, rows }
  const platform = process.platform === 'win32' ? 'win32' : 'posix'
  const sources: GitBarSources = { cli, files: nodeGitFiles, platform, readText: async () => undefined }
  const actions = createGitActions({
    cli,
    files: nodeGitFiles,
    visible: { pty: fakePtyPort().port, gitTerminal: async () => undefined, quietMs: 10 },
    refresh: () => {},
    platform
  })
  const run = (action: GitAction, confirm = async () => true) =>
    actions.run(absolutePath(repo), action, { page: 1, requestId: 1, confirm, output: () => {}, prompt: () => {} })
  return { repo, cli, git, plan, tip, run, sources }
}
describe('Interaktiver Rebase über den Schreibdienst', () => {
  it(
    'übergibt nur das gewählte Tag an den simulierten Transport und prüft das Ziel erneut',
    { timeout: 120000 },
    async () => {
      const { repo, cli, git, plan } = await example()
      const url = 'https://example.invalid/team/project.git'
      await git('remote', 'add', 'tags', url)
      await git('tag', 'v1')
      const calls: string[][] = []
      const run: PanelRun = {
        cli,
        files: nodeGitFiles,
        target: { root: repo, gitDir: join(repo, '.git'), checkout: repo, repository: repo },
        current: () => true,
        validate: async () => true,
        uncertain: () => {},
        pendingReview: new Map(),
        confirm: async () => true,
        launch: async (args, verify) => {
          if (!(await verify())) return { reason: 'refused' }
          calls.push(args)
          return { exitCode: 0, output: '' }
        }
      }
      const input = { kind: 'publish-tag' as const, object: plan.head, remote: 'tags', name: 'v1', previous: url }
      expect(await sendTag(run, input)).toEqual({ ok: true })
      expect(calls[0]?.slice(-3)).toEqual(['--', 'tags', plan.head + ':refs/tags/v1'])
      expect(await sendTag(run, { ...input, previous: 'file:///tmp' })).toEqual({ ok: false, reason: 'refused' })
      run.confirm = async () => {
        await git('remote', 'set-url', 'tags', url + '2')
        return true
      }
      expect(await sendTag(run, input)).toEqual({ ok: false, reason: 'refused' })
      expect(calls).toHaveLength(1)
    }
  )
  it(
    'rettet eine Reflog-Spitze ohne Checkout und prüft Remote und Tag vor jeder Änderung',
    { timeout: 120000 },
    async () => {
      const { plan, run, git, repo, sources, tip } = await example()
      const { head, branch, base } = plan
      const remote = 'second'
      const url = 'https://example.invalid/team/project.git'
      const revision = { head, branch, operation: 'admin' } as const
      const read = await readInspection(repo, { kind: 'reflog' }, sources)
      if (!read.ok) throw Error(read.reason)
      expect(read.text).toContain(head)
      expect(
        await run({ kind: 'revision', edit: { operation: 'branch', branch, head, name: 'recovered', target: base } })
      ).toEqual({ ok: true })
      expect(await tip()).toBe(head)
      expect((await git('rev-parse', 'recovered')).trim()).toBe(base)
      expect(await run({ kind: 'revision', edit: { ...revision, change: { op: 'addRemote', remote, url } } })).toEqual({
        ok: true
      })
      expect(await readInspection(repo, { kind: 'address', remote }, sources)).toMatchObject({ ok: true, text: url })
      const rename = { ...revision, change: { op: 'renameRemote' as const, remote, name: 'renamed', previous: url } }
      expect(
        await run({ kind: 'revision', edit: rename }, async () => {
          await git('remote', 'set-url', remote, url + '2')
          return true
        })
      ).toMatchObject({ reason: 'refused' })
      expect(
        await run({
          kind: 'revision',
          edit: { ...revision, change: { op: 'setRemote', remote, previous: url + '2', url } }
        })
      ).toEqual({ ok: true })
      expect(await run({ kind: 'revision', edit: rename })).toEqual({ ok: true })
      expect(
        await run({
          kind: 'revision',
          edit: { ...revision, change: { op: 'removeRemote', remote: 'renamed', previous: url } }
        })
      ).toEqual({ ok: true })
      await git('tag', 'v1')
      const remove = { ...revision, change: { op: 'deleteTag' as const, name: 'v1', object: head } }
      expect(
        await run({ kind: 'revision', edit: { ...remove, change: { ...remove.change, object: base } } })
      ).toMatchObject({ reason: 'refused' })
      expect(await run({ kind: 'revision', edit: remove })).toEqual({ ok: true })
      expect((await git('tag', '--list')).trim()).toBe('')
    }
  )
  it('ordnet um, ändert die Nachricht und lässt einen Commit weg', { timeout: 120000 }, async () => {
    const { git, plan, run } = await example()
    const [a, b, c] = plan.rows
    plan.rows = [{ ...b!, step: 'reword', message: "Betreff mit ' und $HOME" }, a!, { ...c!, step: 'drop' }]
    expect(await run({ kind: 'interactive-rebase', edit: plan })).toMatchObject({ ok: true })
    expect((await git('log', '--format=%s', '--reverse')).trim()).toBe("base\nBetreff mit ' und $HOME\neins")
  })
  it('verweigert fremde und veröffentlichte Commits und respektiert den Abbruch', { timeout: 120000 }, async () => {
    const { git, plan, run, tip } = await example()
    expect(matchesPlan(plan, [])).toBe(false)
    expect(validOrder([{ ...plan.rows[0]!, step: 'fixup' }])).toBe(false)
    expect(await run({ kind: 'interactive-rebase', edit: plan }, async () => false)).toMatchObject({
      reason: 'cancelled'
    })
    await git('update-ref', 'refs/remotes/origin/other', plan.rows[0]!.hash)
    expect(await run({ kind: 'interactive-rebase', edit: plan })).toMatchObject({ reason: 'refused' })
    expect(await tip()).toBe(plan.head)
  })
  it('fasst zusammen und lässt bei edit die Aufteilung über den Index zu', { timeout: 120000 }, async () => {
    const { git, cli, plan, run, repo, sources, tip } = await example()
    plan.rows[1]!.step = 'fixup'
    plan.rows[2]!.step = 'edit'
    expect(await run({ kind: 'interactive-rebase', edit: plan })).toMatchObject({ ok: true })
    const state = await readWorkingState(repo, sources)
    expect(state).toMatchObject({ ok: true, rebasePause: { split: true } })
    expect(await run({ kind: 'interactive-rebase', edit: { mode: 'split', head: await tip() } })).toMatchObject({
      ok: true
    })
    await cli.stage(repo, ['drei'])
    const next = await readWorkingState(repo, sources)
    if (!next.ok || !next.rebasePause) throw new Error('Pause fehlt')
    expect(
      await run({
        kind: 'interactive-rebase',
        edit: { mode: 'part', head: await tip(), stamp: next.rebasePause.stamp, message: 'Teil' }
      })
    ).toMatchObject({ ok: true })
    expect(await cli.continueOperation(repo, 'rebase')).toMatchObject({ exitCode: 0 })
    expect((await git('log', '--format=%s', '--reverse')).trim()).toBe('base\neins\nTeil')
  })
  it('schreibt Konfliktergebnisse nur bei unverändertem Index und Dateistand', { timeout: 120000 }, async () => {
    const { git, repo, cli, tip, run, sources } = await example()
    await git('switch', '-c', 'topic')
    await writeFile(join(repo, 'eins'), 'topic\n')
    await git('commit', '-am', 'topic')
    const target = await tip()
    await git('switch', 'main')
    await writeFile(join(repo, 'eins'), 'main\n')
    await git('commit', '-am', 'main')
    await cli.editRevision(repo, { operation: 'merge', target, branch: 'main', head: await tip() })
    const before = await readFile(join(repo, 'eins'), 'utf8')
    const index = await readInspection(repo, { kind: 'unmerged', path: 'eins' }, sources)
    if (!index.ok) throw new Error('Index fehlt')
    const resolution = { before, after: 'beide\n', path: 'eins', index: index.text }
    expect(await run({ kind: 'resolve-file', resolution: { ...resolution, index: 'falsch' } })).toMatchObject({
      reason: 'refused'
    })
    expect(await run({ kind: 'resolve-file', resolution })).toEqual({ ok: true })
    expect(await readFile(join(repo, 'eins'), 'utf8')).toBe('beide\n')
    expect(await run({ kind: 'resolve-file', resolution })).toMatchObject({ reason: 'refused' })
    expect(await git('ls-files', '-u')).not.toBe('')
  })
})
