import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { afterEach, beforeEach, describe, it, expect } from 'vitest'
import { mkdtemp, realpath, readdir, readFile, writeFile, rm, mkdir, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import {
  createInboxCoordinator,
  createInboxThreadWriter,
  exchangeInbox,
  type InboxCoordinator
} from '@src/main/agent-inbox'
import { createAppData } from '@src/main/adapters/app-data'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import type { ExchangeCommand } from '@src/shared/agent-inbox/exchange'
import { readProfile } from '@src/shared/agent-profiles/read'

describe('Lokaler Austausch von Inbox-Inhalten', { timeout: 30000 }, () => {
  let directory: string, root: AbsolutePath, other: AbsolutePath, threadId: string
  let coordinator: InboxCoordinator
  const file = (...names: string[]) => absolutePath(join(directory, 'lokal', ...names))
  const send = (command: ExchangeCommand, context = root) =>
    exchangeInbox({ files, data: jsonInbox(createAppData(file)), coordinator, context, live: () => true }, command)
  async function apply(command: Exclude<ExchangeCommand, { kind: 'templates' }>, context = root) {
    const plan = await send(command, context)
    if ('reason' in plan || plan.state !== 'preview') throw new Error(JSON.stringify(plan))
    return send({ ...command, token: plan.token }, context)
  }
  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'inbox-exchange-')))
    root = absolutePath(join(directory, 'projekt'))
    other = absolutePath(join(directory, 'anderes'))
    await mkdir(root)
    await mkdir(other)
    const writer = createInboxThreadWriter(files)
    coordinator = createInboxCoordinator({
      host: inboxHost(file),
      desktop: true,
      files,
      gitFiles,
      writer,
      listWorktrees: async () => ({ reason: 'missing' })
    })
    const result = await writer.create(root, {
      mode: 'addressed',
      title: 'Review',
      to: ['agent:reviewer'],
      kind: 'assignment',
      body: 'Bitte prüfen',
      references: [],
      expectsResponse: true
    })
    if ('reason' in result) throw new Error(result.reason)
    threadId = result.id
    await coordinator.scan(root)
  }, 30000)
  afterEach(async () => {
    await coordinator.dispose()
    await rm(directory, { recursive: true, force: true })
  })
  it('exportiert nur freigegebene Felder und importiert bei ID-Konflikt mit Sicherung als passive Kopie', async () => {
    const folder = join(root, '.minimap', 'chats', threadId)
    const source = join(folder, 'thread.md')
    const original = (await readFile(source, 'utf8')).replace(
      'schema_version: 1',
      'schema_version: 1\nprivate_token: VERTRAULICH'
    )
    await writeFile(source, original)
    const markdown = { kind: 'markdown' as const, threadId, path: 'Review.md' }
    expect(await send(markdown)).toMatchObject({ state: 'preview', messages: 1 })
    expect(await readdir(root)).not.toContain('Review.md')
    expect(await apply(markdown)).toMatchObject({ state: 'done' })
    expect(await readFile(join(root, 'Review.md'), 'utf8')).toContain('Bitte prüfen')
    expect(await send(markdown)).toEqual({ reason: 'exists' })
    expect(await apply({ kind: 'folder', threadId, path: 'Austausch' })).toMatchObject({ state: 'done' })
    const exported = await readFile(join(root, 'Austausch', 'thread.md'), 'utf8')
    expect(exported).not.toContain('VERTRAULICH')
    const restore = { kind: 'import' as const, path: 'Austausch' }
    expect(await send(restore)).toMatchObject({ state: 'preview', conflict: true })
    const result = await apply(restore)
    if ('reason' in result || result.state !== 'done') throw new Error(JSON.stringify(result))
    expect(result.id).not.toBe(threadId)
    expect(await readFile(source, 'utf8')).toBe(original)
    const scan = await createInboxScanner(files, root)()
    const copy = scan.threads.find((item) => item.id === result.id)
    expect(copy).toMatchObject({ lifecycle: 'archived', messages: [{ expectsResponse: false }] })
    const backups = (await readdir(file())).filter((name) => name.startsWith('inbox-history-'))
    expect(backups).toHaveLength(1)
    await createInboxThreadWriter(files).change(root, { threadId: result.id, change: { kind: 'reopen' } })
    expect(await coordinator.scan(root)).toEqual({ value: [] })
  })
  it('verweigert geänderte Vorschauen, neue Formate und Ziele außerhalb des Projekts', async () => {
    await apply({ kind: 'folder', threadId, path: 'Austausch' })
    const request = { kind: 'import' as const, path: 'Austausch' }
    const plan = await send(request)
    if ('reason' in plan || plan.state !== 'preview') throw new Error('Vorschau fehlt')
    const meta = join(root, 'Austausch', 'thread.md')
    const body = await readFile(meta, 'utf8')
    await writeFile(meta, body + 'Nachtrag')
    expect(await send({ ...request, token: plan.token })).toEqual({ reason: 'stale' })
    await writeFile(meta, body.replace('schema_version: 2', 'schema_version: 3'))
    expect(await send(request)).toEqual({ reason: 'invalid' })
    await symlink(other, join(root, 'Link'), 'junction')
    expect(await send({ ...request, path: 'Link' })).toEqual({ reason: 'outside' })
    expect(await send({ kind: 'markdown', threadId, path: '../Extern.md' })).toEqual({ reason: 'outside' })
    expect(await readdir(other)).toEqual([])
  })
  it('aktiviert eine globale Vorlage ausdrücklich pro Umgebung und übernimmt weder Geheimnisse noch Rechte', async () => {
    const directory = join(root, '.minimap', 'agents')
    await mkdir(directory)
    const source = [
      '---',
      'schema_version: 2',
      'id: reviewer',
      'name: Review',
      'provider: claude-code',
      'capabilities: [review]',
      'activation: addressed',
      'capability_profile: full',
      'allowed_targets: [agent:builder]',
      'private_token: GEHEIM',
      '---',
      'Prüfen'
    ].join('\n')
    await writeFile(join(directory, 'reviewer.md'), source)
    expect(await apply({ kind: 'share', id: 'reviewer' })).toMatchObject({ state: 'done' })
    expect(await send({ kind: 'templates' }, other)).toMatchObject({ state: 'templates', items: [{ id: 'reviewer' }] })
    expect(await readdir(other)).toEqual([])
    expect(await apply({ kind: 'activate', id: 'reviewer' }, other)).toMatchObject({ state: 'done' })
    const saved = await readFile(join(other, '.minimap', 'agents', 'reviewer.md'), 'utf8')
    expect(readProfile(saved)).toMatchObject({
      capabilityProfile: 'read-only',
      activation: 'manual',
      allowedTargets: ['human:owner']
    })
    expect(saved).not.toContain('GEHEIM')
    expect(await send({ kind: 'activate', id: 'reviewer' }, other)).toEqual({ reason: 'exists' })
  })
})
