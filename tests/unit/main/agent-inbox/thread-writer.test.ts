import { appendFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, rmdir, symlink, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createInboxThreadWriter } from '@src/main/agent-inbox'
import { readMessage, readThread } from '@src/main/agent-inbox/markdown'
import { writeInboxAnswer } from '@src/main/agent-inbox/write-answer'
import { agentProfileSchema } from '@src/shared/agent-profiles/model'
import * as v from 'valibot'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import type { NewChatInput } from '@src/shared/agent-inbox/chat-writes'

const input: NewChatInput = {
  title: 'Erster Chat',
  to: ['agent:reviewer'],
  kind: 'question',
  expectsResponse: true,
  mode: 'addressed',
  references: [],
  body: 'Bitte prüfen'
}

describe('Schreiben in die Inbox', () => {
  let directory: string
  let root: AbsolutePath
  const writer = createInboxThreadWriter(environmentFiles)

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-inbox-write-')))
    root = absolutePath(join(directory, 'project'))
    await mkdir(root)
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  async function create(): Promise<string> {
    const created = await writer.create(root, input)
    if (!('ok' in created)) throw new Error(created.reason)
    return created.id
  }

  it('schreibt Metadaten und eine unveränderliche Datei je Nachricht', async () => {
    const threadId = await create()
    const folder = join(root, '.minimap', 'chats', threadId)
    const files = await readdir(folder)
    expect(files).toHaveLength(2)
    const first = files.find((name) => name !== 'thread.md')!
    const original = await readFile(join(folder, first), 'utf8')
    const sent = await writer.send(root, { ...input, threadId, body: 'Noch eine Frage', round: true })
    expect(sent).toHaveProperty('ok', true)
    if (!('ok' in sent)) return
    expect(readMessage(await readFile(join(folder, `${sent.id}.md`), 'utf8'))).toMatchObject({
      round: true,
      from: 'human:owner',
      to: ['agent:reviewer'],
      body: 'Noch eine Frage'
    })
    expect(await writer.change(root, { threadId, change: { kind: 'rename', title: 'Neuer Titel' } })).toHaveProperty(
      'ok',
      true
    )
    expect(readThread(await readFile(join(folder, 'thread.md'), 'utf8'))).toMatchObject({ title: 'Neuer Titel' })
    expect(await readFile(join(folder, first), 'utf8')).toBe(original)
  })

  it('bestätigt nur die unveränderte Quelle im offenen Chat mit zulässigen Verweisen', async () => {
    const reference = join(root, 'hinweise')
    await mkdir(reference)
    const created = await writer.create(root, {
      ...input,
      references: [{ kind: 'artifact', path: 'hinweise/Hinweis.md' }]
    })
    if (!('ok' in created)) throw new Error(created.reason)
    const folder = entryPath('.minimap', 'chats', created.id)
    const file = (await readdir(join(root, folder))).find((name) => name !== 'thread.md')!
    const message = entryPath(folder, file)
    const id = file.slice(0, -3)
    const versionOf = async () => {
      const read = await environmentFiles.readText(root, message)
      if ('reason' in read) throw new Error(read.reason)
      return read.version
    }

    const initial = await versionOf()
    expect(await writer.sourceMatches(root, created.id, id, initial)).toBe(true)
    const outside = join(directory, 'extern')
    await mkdir(outside)
    await rmdir(reference)
    await symlink(outside, reference, 'junction')
    expect(await writer.sourceMatches(root, created.id, id, initial)).toBe(false)
    await unlink(reference)
    await mkdir(reference)
    await appendFile(join(root, message), '\nNachtrag\n')
    expect(await writer.sourceMatches(root, created.id, id, initial)).toBe(false)
    const latest = await versionOf()
    expect(await writer.sourceMatches(root, created.id, id, latest)).toBe(true)
    await writer.change(root, { threadId: created.id, change: { kind: 'archive' } })
    expect(await writer.sourceMatches(root, created.id, id, latest)).toBe(false)
  })

  it('verweigert Löschen offener Chats und Senden an archivierte Chats', async () => {
    const threadId = await create()
    const change = (kind: 'delete' | 'archive' | 'reopen') => writer.change(root, { threadId, change: { kind } })
    expect(await change('delete')).toEqual({ reason: 'not-archived' })
    expect(await change('archive')).toHaveProperty('ok', true)
    expect(await writer.send(root, { ...input, threadId })).toEqual({ reason: 'archived' })
    expect(await change('reopen')).toHaveProperty('ok', true)
    expect(await writer.send(root, { ...input, threadId, to: ['agent:outsider'] })).toEqual({
      reason: 'invalid-recipients'
    })
    expect(await change('archive')).toHaveProperty('ok', true)
    expect(await change('delete')).toHaveProperty('ok', true)
    expect(await readdir(join(root, '.minimap', 'chats'))).toEqual([])
  })

  it('veröffentlicht dieselbe reservierte Antwort nur einmal und lehnt andere Inhalte unter ihrer ID ab', async () => {
    const threadId = await create()
    const folder = join(root, '.minimap', 'chats', threadId)
    const first = (await readdir(folder)).find((name) => name !== 'thread.md')!.slice(0, -3)
    const answer = {
      id: 'bbffbadc-7bb0-4b13-b3d1-c28649a51116',
      threadId,
      createdAt: '2026-12-11T12:00:00Z',
      from: 'agent:reviewer',
      to: ['human:owner'],
      kind: 'response' as const,
      replyTo: first,
      correlationId: first,
      expectsResponse: false,
      references: [],
      body: 'Geprüft'
    }
    const result = { ok: true, id: answer.id }
    expect(await writer.publishMessage(root, answer)).toEqual(result)
    expect(await writer.publishMessage(root, answer)).toEqual(result)
    expect(await writer.publishMessage(root, { ...answer, body: 'Fremder Inhalt' })).toEqual({ reason: 'exists' })
    expect(await readdir(folder)).toHaveLength(3)
  })

  it('schreibt eine delegierte Übergabe unter der reservierten ID und mit derselben Kausalität', async () => {
    const created = await writer.create(root, { ...input, to: ['agent:reviewer', 'agent:implementer'] })
    if (!('ok' in created)) throw new Error(created.reason)
    const folder = join(root, '.minimap', 'chats', created.id)
    const first = (await readdir(folder)).find((name) => name !== 'thread.md')!
    const message = readMessage(await readFile(join(folder, first), 'utf8'))
    if ('reason' in message) throw new Error(message.reason)
    const body = [
      '## Goal',
      'Prüfen',
      '## Decisions',
      'Keine',
      '## Changed artifacts',
      'Keine',
      '## Open questions',
      'Keine',
      '## Next step',
      'Antwort schreiben'
    ].join('\n')
    const answer = {
      id: 'bbffbadc-7bb0-4b13-b3d1-c28649a51116',
      createdAt: '2026-12-11T12:00:00Z',
      message: { ...message, fingerprint: 'version', isNew: true },
      profile: v.parse(agentProfileSchema, {
        name: 'Prüfer',
        id: 'reviewer',
        body: '',
        allowedTargets: ['agent:implementer']
      }),
      decision: { kind: 'delegate' as const, target: 'agent:implementer', body }
    }
    let prepared = false
    await expect(
      writeInboxAnswer(writer, root, answer, async () => {
        // Die Frist läuft ab, nachdem die Datei vorbereitet, aber noch nicht sichtbar ist.
        prepared = (await readdir(folder)).some((name) => name.startsWith('.' + answer.id + '.md.minimap-'))
        return false
      })
    ).resolves.toEqual({ reason: 'failed' })
    expect(prepared).toBe(true)
    expect(await readdir(folder)).toHaveLength(2)
    await expect(writeInboxAnswer(writer, root, answer)).resolves.toEqual({ ok: true })
    await expect(writeInboxAnswer(writer, root, answer)).resolves.toEqual({ ok: true })
    expect(await readdir(folder)).toHaveLength(3)
    expect(readMessage(await readFile(join(folder, answer.id + '.md'), 'utf8'))).toMatchObject({
      kind: 'handoff',
      from: 'agent:reviewer',
      to: ['agent:implementer'],
      expectsResponse: true,
      replyTo: message.id,
      correlationId: message.correlationId
    })
    await expect(
      writeInboxAnswer(writer, root, {
        ...answer,
        decision: { ...answer.decision, target: 'agent:unbekannt' }
      })
    ).resolves.toEqual({ reason: 'unauthorized' })
    // Die Antwort auf ein Bündel gilt allen Absendern, aber nur erlaubten (agent-inbox/55).
    const reply = { ...answer, decision: { kind: 'reply' as const, body: 'Beides erledigt' } }
    const senders = ['agent:implementer', 'agent:unbekannt']
    await expect(writeInboxAnswer(writer, root, { ...reply, senders })).resolves.toEqual({ reason: 'unauthorized' })
  })

  it('verweigert das Veröffentlichen einer unvollständigen Übergabe', async () => {
    expect(await writer.create(root, { ...input, kind: 'handoff' })).toEqual({ reason: 'invalid-fields' })
  })

  it('ergänzt gitignore nur auf Aufforderung und höchstens einmal', async () => {
    await create()
    const path = join(root, '.gitignore')
    await expect(readFile(path, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await writer.ignoreOffered(root)).toBe(true)
    expect(await writer.ignore(root)).toEqual({ ok: true })
    expect(await writer.ignoreOffered(root)).toBe(false)
    expect(await writer.ignore(root)).toEqual({ ok: true })
    expect(await readFile(path, 'utf8')).toBe('/.minimap/chats/\n')
  })
})
