import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { readWorkingState } from '@src/main/git/git-bar'
import { expect, it, vi, type TestContext } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { createGitActions } from '@src/main/git/git-actions'
import { absolutePath } from '@src/shared/brands'
import { fakePtyPort } from '@tests/fakes/pty'

for (const kind of ['push', 'force-push'] as const)
  it(`P1-C: ${kind} übernimmt keine konfigurierte Löschung oder Spiegelung`, { timeout: 60000 }, async (context) => {
    const { cwd, git, cli, read, before } = await setup(context)
    const bare = path.join(cwd, 'ziel.git')
    await git('init', '--bare', '--quiet', bare)
    await git('remote', 'add', 'origin', bare)
    await git('push', 'origin', 'main:refs/heads/topic')
    await git('push', '-u', 'origin', 'main')
    await git('config', 'remote.origin.push', ':refs/heads/topic')
    expect(await git('push', '--dry-run', '--porcelain')).toContain('[deleted]')
    const state = await read()
    if (!state.ok || !state.review) throw Error('Stand fehlt')
    const ptys = fakePtyPort()
    const spawn = ptys.port.spawn.bind(ptys.port)
    ptys.port.spawn = (request) => {
      const handle = spawn(request)
      queueMicrotask(() => ptys.last().exit({ code: 0 }))
      return handle
    }
    const service = createGitActions({
      cli,
      files: nodeGitFiles,
      platform: process.platform === 'win32' ? 'win32' : 'posix',
      visible: { pty: ptys.port, gitTerminal: async () => ({ file: 'git', name: 'git', args: [], env: {} }) },
      refresh: vi.fn()
    })
    const pending = service.run(cwd, kind === 'push' ? { kind, source: state.review } : { kind }, {
      page: 1,
      requestId: 1,
      output: vi.fn(),
      prompt: vi.fn()
    })
    if (kind === 'force-push') {
      expect(await pending).toEqual({ ok: false, reason: 'refused' })
      expect(ptys.spawned).toHaveLength(0)
      expect(await git('--git-dir=' + bare, 'rev-parse', 'refs/heads/topic')).toBe(await git('rev-parse', 'HEAD'))
      return
    }
    expect(await pending).toEqual({ ok: true })
    expect(ptys.spawned).toHaveLength(1)
    const args = ptys.last().request.args
    expect(args.slice(-2)).toEqual(['origin', before + ':refs/heads/main'])
    expect(args).not.toContain('--force-with-lease')
    await git(...args)
    await git('config', 'remote.origin.mirror', 'true')
    await expect(git(...args)).rejects.toThrow()
    expect(await git('--git-dir=' + bare, 'rev-parse', 'refs/heads/topic')).toBe(await git('rev-parse', 'HEAD'))
  })

async function setup({ onTestFinished }: TestContext) {
  const cwd = absolutePath(await mkdtemp(path.join(tmpdir(), 'git-commit-review-')))
  onTestFinished(() => rm(cwd, { force: true, recursive: true, maxRetries: 5 }))
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
    GIT_CONFIG_GLOBAL: path.join(cwd, 'empty-config'),
    GIT_CONFIG_NOSYSTEM: '1',
    HOME: cwd
  }
  const git = async (...args: string[]) =>
    (await promisify(execFile)('git', args, { cwd, env, windowsHide: true })).stdout.trim()
  await git('init', '--quiet', '-b', 'main')
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.invalid')
  await git('commit', '--allow-empty', '-m', 'Basis')
  const before = await git('rev-parse', 'HEAD')
  await writeFile(path.join(cwd, 'a'), 'A')
  await git('add', 'a')
  const tree = await git('write-tree')
  let afterTree: (() => Promise<void>) | undefined
  let beforeUpdate: (() => Promise<void>) | undefined
  let updates = 0
  let loseResult = false
  const cli = gitCliOn({
    async runGit(args) {
      const update = args.includes('update-ref')
      if (update) {
        updates++
        await beforeUpdate?.()
      }
      // Wie im Git-Port ist ein fehlender Konfigurationswert ein Exitcode, keine Ausnahme.
      const result = await new Promise<{ stdout: string; stderr: string; exitCode: number }>((resolve) => {
        execFile('git', args, { cwd, env, windowsHide: true }, (error, stdout, stderr) =>
          resolve({ exitCode: error ? Number(error.code) : 0, stdout, stderr })
        )
      })
      if (args.includes('commit-tree')) await afterTree?.()
      if (update && loseResult) return { reason: 'timeout' }
      return result
    }
  })
  const platform = process.platform === 'win32' ? 'win32' : 'posix'
  const read = () => readWorkingState(cwd, { cli, files: nodeGitFiles, platform, readText: async () => undefined })
  const state = await read()
  if (!state.ok || !state.review) throw new Error('Bestätigungsstand fehlt')
  const action = { kind: 'commit', message: 'Nur A', review: state.review } as const
  const create = () =>
    createGitActions({
      cli,
      platform,
      files: nodeGitFiles,
      visible: { pty: fakePtyPort().port, gitTerminal: async () => undefined },
      refresh: vi.fn()
    })
  let actions = create()
  const run = (request = action) =>
    actions.run(cwd, request, { page: 1, requestId: 1, prompt: vi.fn(), output: vi.fn() })
  async function stageB() {
    await writeFile(path.join(cwd, 'b'), 'B')
    await git('add', 'b')
  }
  return {
    run,
    before,
    git,
    tree,
    stageB,
    action,
    read,
    cwd,
    cli,
    afterTree(fn: () => Promise<void>) {
      afterTree = fn
    },
    restart() {
      actions.dispose()
      actions = create()
    },
    updates: () => updates,
    beforeUpdate(fn: () => Promise<void>) {
      beforeUpdate = fn
    },
    loseResult() {
      loseResult = true
    }
  }
}

it('P1-B: Eine spätere Vormerkung darf nicht im zuvor angeforderten Commit landen', { timeout: 60000 }, async (ctx) => {
  const { run, before, git, stageB } = await setup(ctx)
  await stageB()
  expect(await run()).toEqual({ ok: false, reason: 'refused' })
  expect(await git('rev-parse', 'HEAD')).toBe(before)
  expect(await git('diff', '--cached', '--name-only')).toContain('b')
})

it(
  'beim letzten Schritt kommt B hinzu, nur der bestätigte Baum von A wird veröffentlicht',
  { timeout: 60000 },
  async (ctx) => {
    const repo = await setup(ctx)
    repo.beforeUpdate(repo.stageB)
    expect(await repo.run()).toEqual({ ok: true })
    expect(await repo.git('rev-parse', 'HEAD^{tree}')).toBe(repo.tree)
    expect(await repo.git('rev-parse', 'HEAD^')).toBe(repo.before)
    expect(await repo.git('diff', '--cached', '--name-only')).toBe('b')
    expect(repo.updates()).toBe(1)
  }
)

it(
  'verlorene Antwort führt zu ungewissem Ergebnis und selbst mit alter Anfrage zu keinem zweiten Commit',
  { timeout: 60000 },
  async (ctx) => {
    const repo = await setup(ctx)
    repo.loseResult()
    expect(await repo.run()).toEqual({ ok: false, reason: 'uncertain' })
    expect(await repo.git('rev-parse', 'HEAD^{tree}')).toBe(repo.tree)
    // Kein bestätigtes Prozessende. Erst ein neuer Dienst prüft den alten Auftrag erneut.
    expect(await repo.run()).toEqual({ ok: false, reason: 'busy' })
    repo.restart()
    expect(await repo.run()).toEqual({ ok: false, reason: 'refused' })
    expect(repo.updates()).toBe(1)
  }
)

it(
  'falscher Checkout, Signaturpflicht, Hook-Pfad und Branchwechsel sperren die Aktualisierung',
  { timeout: 60000 },
  async (ctx) => {
    const { git, run, action, before, updates } = await setup(ctx)
    const refused = { ok: false, reason: 'refused' }
    expect(await run({ ...action, review: { ...action.review, location: '0'.repeat(64) } })).toEqual(refused)
    await git('config', 'commit.gpgsign', 'true')
    expect(await run()).toEqual(refused)
    await git('config', 'commit.gpgsign', 'false')
    await git('config', 'core.hooksPath', 'custom')
    expect(await run()).toEqual(refused)
    await git('config', '--unset', 'core.hooksPath')
    await git('switch', '-c', 'other')
    expect(await run()).toEqual(refused)
    expect(await git('rev-parse', 'HEAD')).toBe(before)
    expect(updates()).toBe(0)
  }
)

it(
  'eine spätere Entfernung aus dem Index oder ein neuer Elternstand verhindern den alten Auftrag',
  { timeout: 60000 },
  async (ctx) => {
    const { run, git, updates } = await setup(ctx)
    await git('restore', '--staged', 'a')
    expect(await run()).toEqual({ ok: false, reason: 'refused' })
    await git('commit', '--allow-empty', '-m', 'Zwischenstand')
    const parent = await git('rev-parse', 'HEAD')
    await git('add', 'a')
    expect(await run()).toEqual({ ok: false, reason: 'refused' })
    expect(await git('rev-parse', 'HEAD')).toBe(parent)
    expect(updates()).toBe(0)
  }
)

it(
  'die Freigabe erfasst bei einer Umbenennung Quelle und Ziel einschließlich Leerzeichen',
  { timeout: 60000 },
  async (ctx) => {
    const { git, read, run, action } = await setup(ctx)
    await git('commit', '-m', 'A')
    await git('mv', 'a', 'neuer Name')
    const tree = await git('write-tree')
    const state = await read()
    if (!state.ok || !state.review) throw new Error('Bestätigungsstand für die Umbenennung fehlt')
    expect(await run({ ...action, review: state.review })).toEqual({ ok: true })
    expect(await git('rev-parse', 'HEAD^{tree}')).toBe(tree)
    expect(await git('status', '--porcelain')).toBe('')
  }
)

it(
  'späte Signaturpflicht, Hook-Pfad und Integrationszustand verhindern die Referenzänderung',
  { timeout: 60000 },
  async (ctx) => {
    const { cwd, git, run, afterTree, updates, before } = await setup(ctx)
    afterTree(async () => {
      await git('config', 'commit.gpgsign', 'true')
    })
    expect(await run()).toEqual({ ok: false, reason: 'refused' })
    await git('config', 'commit.gpgsign', 'false')
    afterTree(async () => {
      await git('config', 'core.hooksPath', 'custom')
    })
    expect(await run()).toEqual({ ok: false, reason: 'refused' })
    await git('config', '--unset', 'core.hooksPath')
    afterTree(() => writeFile(path.join(cwd, '.git', 'merge_head'), before + '\n'))
    expect(await run()).toEqual({ ok: false, reason: 'refused' })
    expect(await git('rev-parse', 'HEAD')).toBe(before)
    expect(updates()).toBe(0)
  }
)

it(
  'die Vorschau zeigt auch bei lokaler Ersetzung den tatsächlich vorgemerkten Inhalt',
  { timeout: 60000 },
  async (ctx) => {
    const { cwd, git, run, cli } = await setup(ctx)
    const oid = await git('rev-parse', ':a')
    await writeFile(path.join(cwd, 'b'), 'B')
    const other = await git('hash-object', '-w', 'b')
    await git('replace', oid, other)
    expect(await git('show', ':a')).toBe('B')
    expect(await cli.workingPatch(cwd, true, ['a'])).toMatchObject({ stdout: expect.stringContaining('+A') })
    expect(await run()).toEqual({ ok: true })
    expect(await git('--no-replace-objects', 'show', 'HEAD:a')).toBe('A')
  }
)
