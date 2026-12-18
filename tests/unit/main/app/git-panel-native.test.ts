import { execFile } from 'node:child_process'
import { readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { it, expect } from 'vitest'
import { setup, slow } from './git-panel-fixture'

it('der signierte Commit und sein Amend behalten die konfigurierten SSH-Signaturen', slow, async (ctx) => {
  const { git, run, stage, review, dir } = await setup(ctx)
  const key = path.join(dir, 'test-key')
  await promisify(execFile)('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', key], { windowsHide: true })
  const signers = path.join(dir, 'signers')
  await writeFile(signers, 'qa@example.invalid ' + (await readFile(key + '.pub', 'utf8')))
  await git('config', 'gpg.format', 'ssh')
  await git('config', 'user.signingkey', key)
  await git('config', 'gpg.ssh.allowedSignersFile', signers)
  await git('config', 'commit.gpgsign', 'true')
  expect(await run({ kind: 'commit', manual: true, message: 'Signiert', review: await stage() })).toHaveProperty(
    'ok',
    true
  )
  await git('verify-commit', 'HEAD')
  expect(await run({ kind: 'amend', message: 'Korrektur', review: await review() })).toHaveProperty('ok', true)
  await git('verify-commit', 'HEAD')
})

it('getrenntes Push-Remote und anderer Zielname bleiben an die Vorschau gebunden', slow, async (ctx) => {
  const { git, run, start, review, dir, remote, pty } = await setup(ctx)
  const old = await start()
  await git('push', '-u', 'origin', 'main:stable')
  const fork = path.join(dir, 'fork.git')
  await git('init', '--bare', '-q', fork)
  await git('remote', 'add', 'fork', fork)
  await git('config', 'branch.main.pushRemote', 'fork')
  await git('config', 'remote.fork.push', 'refs/heads/main:refs/heads/review')
  await git('commit', '--allow-empty', '-qm', 'Zwei')
  const source = await review()
  expect(source.push).toMatchObject({ remote: 'fork', target: 'review' })
  await git('remote', 'set-url', 'fork', path.join(dir, 'anderes.git'))
  expect(await run({ kind: 'push', source })).toMatchObject({ reason: 'refused' })
  expect(pty.spawned).toHaveLength(0)
  await git('remote', 'set-url', 'fork', fork)
  expect(await run({ kind: 'push', source })).toEqual({ ok: true })
  expect(await git('--git-dir=' + fork, 'rev-parse', 'review')).toBe(source.head)
  expect(await remote('rev-parse', 'stable')).toBe(old)
})

it('beim Force-Push-Dialog entwerten ein Branchwechsel und ein neues Remote die Freigabe', slow, async (ctx) => {
  const { git, run, start, review, dir, remote, confirm, pty } = await setup(ctx)
  const old = await start()
  await git('push', '-u', 'origin', 'main')
  await git('commit', '--allow-empty', '-qm', 'Nicht vorspulen')
  const published = await git('rev-parse', 'HEAD')
  await git('push', 'origin', 'main')
  await git('switch', '-c', 'topic', old)
  await git('branch', '--set-upstream-to=origin/main')
  await git('config', 'push.default', 'upstream')
  await git('commit', '--allow-empty', '-qm', 'Lokal')
  const source = await review()
  confirm.mockImplementationOnce(async () => {
    await git('switch', 'main')
    return true
  })
  expect(await run({ kind: 'push', source })).toMatchObject({ reason: 'refused' })
  await git('switch', 'topic')
  confirm.mockImplementationOnce(async () => {
    await git('remote', 'set-url', 'origin', path.join(dir, 'other.git'))
    return true
  })
  expect(await run({ kind: 'push', source })).toMatchObject({ reason: 'refused' })
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(pty.spawned.filter((t) => t.request.args.some((arg) => arg.startsWith('--force')))).toHaveLength(0)
  expect(await remote('rev-parse', 'main')).toBe(published)
})

it('erstellt den ersten Commit, setzt den Upstream und erhält beim Amend die Wurzel', slow, async (ctx) => {
  const { git, run, stage, review, remote, confirm } = await setup(ctx)
  const state = await stage()
  expect(state.head).toBe('(initial)')
  const result = await run({
    kind: 'commit',
    manual: true,
    message: 'Start',
    review: state,
    publish: { remote: 'origin' }
  })
  expect(result).toEqual({ ok: true })
  const original = await git('rev-parse', 'HEAD')
  expect(await remote('rev-parse', 'main')).toBe(original)
  expect(await git('rev-parse', '--abbrev-ref', '@{u}')).toBe('origin/main')
  const amend = { kind: 'amend', review: await review(), message: 'Neu' } as const
  expect(await run(amend)).toEqual({ ok: false, reason: 'cancelled' })
  expect(await git('rev-parse', 'HEAD')).toBe(original)
  confirm.mockResolvedValueOnce(true)
  expect(await run(amend)).toHaveProperty('ok', true)
  expect(await git('log', '-1', '--format=%s')).toBe('Neu')
  expect(await git('rev-list', '--count', 'HEAD')).toBe('1')
  expect(await remote('rev-parse', 'main')).toBe(original)
  expect(await run(amend)).toMatchObject({ reason: 'refused' })
})

it('Amend des lokalen Commits erhält Nachricht und Autor ohne zusätzliche Frage', slow, async (ctx) => {
  const { start, stage, run, git, confirm } = await setup(ctx)
  await start()
  await git('config', 'user.name', 'Anderer Name')
  expect(await run({ kind: 'amend', review: await stage('Neu') })).toHaveProperty('ok', true)
  expect(await git('log', '-1', '--format=%an %s')).toBe('Git Probe Basis')
  expect(await git('show', 'HEAD:a')).toBe('Neu')
  expect(confirm).not.toHaveBeenCalled()
})

it('spätes Vormerken und ein angefangener Merge verhindern den manuellen Start', slow, async (ctx) => {
  const { start, stage, run, cwd, git, pty } = await setup(ctx)
  const old = await start()
  const review = await stage('vorher')
  const action = { kind: 'commit', manual: true, review, message: 'Anpassung' } as const
  await writeFile(path.join(cwd, 'b'), 'andere Arbeit')
  await git('add', 'b')
  expect(await run(action)).toMatchObject({ reason: 'refused' })
  expect(await git('diff', '--cached', '--name-only')).toBe('a\nb')
  await git('restore', '--staged', 'b')
  await writeFile(path.join(cwd, '.git', 'MERGE_HEAD'), old + '\n')
  expect(await run(action)).toMatchObject({ reason: 'refused' })
  expect(pty.spawned).toHaveLength(0)
  expect(await git('rev-parse', 'HEAD')).toBe(old)
})

it('geänderter Branch während der Amend-Frage verhindert die Umschreibung', slow, async (ctx) => {
  const { start, review, run, confirm, git, pty } = await setup(ctx)
  const old = await start()
  await git('push', '-u', 'origin', 'main')
  confirm.mockImplementationOnce(async () => {
    await git('switch', '-c', 'anderer')
    return true
  })
  expect(await run({ kind: 'amend', message: 'Andere Nachricht', review: await review() })).toMatchObject({
    reason: 'refused'
  })
  expect(pty.spawned).toHaveLength(0)
  for (const name of ['main', 'anderer']) expect(await git('rev-parse', name)).toBe(old)
})

it('Hook ändert den Baum, sein Index bleibt konsistent und es geht nichts zum Remote', slow, async (ctx) => {
  const { start, stage, run, git, hook, remote, cwd, pty, review: read, confirm } = await setup(ctx)
  const before = await start()
  await git('push', '-u', 'origin', 'main')
  const review = await stage('vorher')
  await writeFile(path.join(cwd, 'b'), 'andere Arbeit')
  await hook('pre-commit', 'if GIT_INDEX_FILE="$PWD/.git/index" git add b; then exit 1; fi\necho hook > a\ngit add a')
  const result = await run({ kind: 'commit', manual: true, review, message: 'Anpassung', publish: {} })
  expect(result).toMatchObject({ ok: false, reason: 'changed-commit', commitKept: true })
  expect(await git('show', 'HEAD:a')).toBe('hook')
  expect(await git('diff', '--cached', '--name-only')).toBe('')
  expect(await git('status', '--porcelain')).toBe('?? b')
  expect(await remote('rev-parse', 'main')).toBe(before)
  expect(pty.spawned).toHaveLength(1)
  const source = await read()
  expect(await run({ kind: 'push', source })).toMatchObject({ reason: 'cancelled' })
  expect(await remote('rev-parse', 'main')).toBe(before)
  expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ body: expect.stringContaining(source.head) }))
  confirm.mockResolvedValueOnce(true)
  expect(await run({ kind: 'push', source })).toEqual({ ok: true })
  expect(await remote('rev-parse', 'main')).toBe(source.head)
})

it('der erste Push verwendet nach der Remote-Auswahl keine ausgetauschte Adresse', slow, async (ctx) => {
  const { start, review, git, run, dir, pty } = await setup(ctx)
  await start()
  const source = await review()
  await git('remote', 'set-url', 'origin', path.join(dir, 'Ersatz.git'))
  expect(await run({ kind: 'push-upstream', branch: 'main', remote: 'origin', source })).toEqual({
    ok: false,
    reason: 'refused'
  })
  expect(pty.spawned).toHaveLength(0)
})

it(
  'ein abgelehnter Hook, eine Signatur ohne Schlüssel und eine fremde Sperre bewahren den Stand',
  slow,
  async (ctx) => {
    const { start, stage, run, hook, git, cwd } = await setup(ctx)
    const old = await start()
    const action = {
      kind: 'commit',
      manual: true,
      review: await stage('Zweite'),
      message: 'Test',
      publish: { remote: 'origin' }
    } as const
    const blocker = await hook('pre-commit', 'echo abgelehnt >&2\nexit 1')
    expect(await run(action)).toMatchObject({ ok: false, reason: 'failed' })
    await rm(blocker)
    await git('config', 'commit.gpgSign', 'true')
    await git('config', 'gpg.format', 'ssh')
    await git('config', 'user.signingkey', path.join(cwd, 'nicht-vorhanden'))
    expect(await run(action)).toMatchObject({ ok: false, reason: 'failed' })
    const lock = path.join(cwd, '.git/index.lock')
    await writeFile(lock, 'fremd')
    expect(await run(action)).toMatchObject({ reason: 'refused' })
    expect(await readFile(lock, 'utf8')).toBe('fremd')
    expect(await git('rev-parse', 'HEAD')).toBe(old)
    expect(await git('diff', '--cached', '--name-only')).toBe('a')
  }
)

it('abweichendes Ziel und Ablehnung beim kombinierten Push behalten genau einen neuen Commit', slow, async (ctx) => {
  const { start, stage, review, run, git, remote, hook } = await setup(ctx)
  const old = await start()
  await git('push', '-u', 'origin', 'main:stable')
  await git('config', 'push.default', 'upstream')
  const block = await hook('pre-receive', 'exit 1')
  expect(
    await run({ kind: 'commit', manual: true, review: await stage('Neu'), message: 'Zwei', publish: {} })
  ).toMatchObject({ ok: false, commitKept: true })
  expect(await remote('rev-parse', 'stable')).toBe(old)
  await rm(block)
  expect(await run({ kind: 'push', source: await review() })).toEqual({ ok: true })
  expect(await remote('rev-parse', 'stable')).toBe(await git('rev-parse', 'main'))
  expect(await git('rev-list', '--count', 'main')).toBe('2')
})

it('nach Ablehnung schützt die ausdrückliche Lease auch vor Fetch und einem neuen Remote-Commit', slow, async (ctx) => {
  const { start, review, run, git, remote, confirm, pty } = await setup(ctx)
  const old = await start()
  await git('push', '-u', 'origin', 'main')
  await git('commit', '--allow-empty', '-qm', 'Fremd')
  const expected = await git('rev-parse', 'HEAD')
  await git('push', 'origin', 'main')
  await git('commit', '--allow-empty', '-qm', 'Weiter')
  const latest = await git('rev-parse', 'HEAD')
  await git('switch', '-c', 'local', old)
  await git('branch', '--set-upstream-to=origin/main')
  await git('config', 'push.default', 'upstream')
  await git('commit', '--allow-empty', '-qm', 'Lokal')
  const source = await review()
  confirm.mockImplementationOnce(async () => {
    await git('push', 'origin', latest + ':refs/heads/main')
    await git('fetch', 'origin')
    return true
  })
  expect(await run({ kind: 'push', source })).toMatchObject({ ok: false, reason: 'rejected' })
  expect(confirm).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'Force Push', body: expect.stringContaining(expected) })
  )
  expect(await remote('rev-parse', 'main')).toBe(latest)
  expect(pty.last().request.args).toContain('--force-with-lease=refs/heads/main:' + expected)
  confirm.mockResolvedValueOnce(true)
  expect(await run({ kind: 'push', source })).toEqual({ ok: true })
  expect(await remote('rev-parse', 'main')).toBe(source.head)
  expect(pty.last().request.args).not.toContain('--force')
})
