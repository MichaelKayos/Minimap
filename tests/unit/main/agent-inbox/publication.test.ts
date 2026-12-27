import { appendFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createInboxThreadWriter } from '@src/main/agent-inbox'
import { readMessage, readThread } from '@src/main/agent-inbox/markdown'
import type { InboxJournal } from '@src/main/ports/inbox-journal'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'

const input = {
  inboxId: 'repository',
  actor: 'agent:builder',
  idempotencyKey: 'build-47',
  title: 'Prüfung',
  to: ['agent:reviewer'],
  kind: 'assignment' as const,
  expectsResponse: true,
  references: [],
  context: { branch: 'main' },
  body: 'Bitte prüfen'
}
const active = async () => true
const rejected = async () => false
const executionId = 'c0c44ec0-d776-4d94-8adb-9df22acd73c0'

describe('Dauerhafte Publikation', () => {
  let directory: string
  let root: AbsolutePath
  let journal: InboxJournal
  const writer = createInboxThreadWriter(environmentFiles)
  const open = async () => {
    const file = await inboxJournal((...parts) => absolutePath(join(directory, 'publication', ...parts)))(root)
    if ('reason' in file) throw new Error(file.reason)
    return file
  }

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-publication-')))
    root = absolutePath(join(directory, 'project'))
    await mkdir(root)
    journal = await open()
  })
  afterEach(async () => {
    await journal.close()
    await rm(directory, { recursive: true, force: true })
  })

  async function publish() {
    const result = await writer.publish(root, journal, input, active)
    if ('reason' in result) throw new Error(result.reason)
    return result
  }

  it('schreibt nur eine abweichende Priorität in die Datei', async () => {
    const texts: string[] = []
    for (const priority of ['urgent', 'normal', undefined] as const) {
      const made = await writer.publish(
        root,
        journal,
        { ...input, idempotencyKey: String(priority), ...(priority ? { priority } : {}) },
        active
      )
      if ('reason' in made) throw new Error(made.reason)
      const path = join(root, '.minimap', 'chats', made.threadId, made.messageId + '.md')
      texts.push(await readFile(path, 'utf8'))
    }
    expect(readMessage(texts[0]!)).toMatchObject({ priority: 'urgent' })
    expect(texts[1]).not.toContain('priority')
    expect(texts[2]).not.toContain('priority')
  })

  it('führt die nächste eingereihte Publikation trotz eines Fehlers der ersten aus', async () => {
    const failure = new Error('Prüfung abgebrochen')
    const first = writer.publish(root, journal, input, active, {
      witness: async () => {
        throw failure
      },
      before: active
    })
    const next = writer.publish(root, journal, input, active, { witness: rejected, before: active })
    expect(await Promise.allSettled([first, next])).toEqual([
      { status: 'rejected', reason: failure },
      { status: 'fulfilled', value: { reason: 'missing' } }
    ])
  })

  it('reserviert konkurrierende Wiederholungen einmal und bindet den Schlüssel an Inbox, Absender und Inhalt', async () => {
    const [one, two] = await Promise.all([publish(), publish()])
    expect(one).toEqual(two)
    const folder = join(root, '.minimap', 'chats', one.threadId)
    expect(await readdir(folder)).toHaveLength(2)
    expect(readThread(await readFile(join(folder, 'thread.md'), 'utf8'))).toMatchObject({
      schemaVersion: 2,
      createdBy: input.actor
    })
    expect(readMessage(await readFile(join(folder, one.messageId + '.md'), 'utf8'))).toMatchObject({
      schemaVersion: 2,
      from: input.actor,
      context: input.context,
      body: input.body
    })
    expect(await writer.publish(root, journal, { ...input, body: 'Änderung' }, active)).toEqual({ reason: 'conflict' })
    for (const override of [{ actor: 'agent:other' }, { inboxId: 'other' }]) {
      const next = await writer.publish(root, journal, { ...input, ...override }, active)
      expect(next).toHaveProperty('ok', true)
      expect(next).not.toEqual(one)
    }
  })

  it('hält beim Abbruch vor der Nachricht nur Metadaten und setzt nach Neustart mit denselben IDs fort', async () => {
    let writes = 0
    const interrupted = createInboxThreadWriter({
      ...environmentFiles,
      async createExclusive(...args) {
        if (++writes === 2) return { reason: 'changed' }
        return environmentFiles.createExclusive(...args)
      }
    })
    expect(await interrupted.publish(root, journal, input, active)).toEqual({ reason: 'changed' })
    const chats = join(root, '.minimap', 'chats')
    const [id] = await readdir(chats)
    expect(await readdir(join(chats, id!))).toEqual(['thread.md'])
    await journal.close()
    journal = await open()
    const saved = await publish()
    expect(saved.threadId).toBe(id)
    expect(await readdir(join(chats, id!))).toHaveLength(2)
  })

  it('erkennt die schon sichtbare Nachricht nach verlorenem Abschluss und repariert keine veränderte Datei', async () => {
    let lines = 0
    const incomplete: InboxJournal = {
      ...journal,
      append: (line) => (++lines === 2 ? Promise.resolve({ reason: 'unavailable' }) : journal.append(line))
    }
    expect(await writer.publish(root, incomplete, input, active)).toEqual({ reason: 'unavailable' })
    await journal.close()
    journal = await open()
    const saved = await publish()
    const path = join(root, '.minimap', 'chats', saved.threadId, saved.messageId + '.md')
    await appendFile(path, '\n')
    expect(await writer.publish(root, journal, input, active)).toEqual({ reason: 'conflict' })
    await unlink(path)
    expect(await writer.publish(root, journal, input, active)).toEqual({ reason: 'conflict' })
    expect(await readdir(join(root, '.minimap', 'chats', saved.threadId))).toEqual(['thread.md'])
  })

  it('lässt mehrere Nachrichten und nur einen Abschluss je Ausführung zu, auch über einen Neustart', async () => {
    const first = await publish()
    const ongoing = { ...input, executionId, threadId: first.threadId, idempotencyKey: 'step' }
    expect(await writer.publish(root, journal, ongoing, active)).toHaveProperty('ok', true)
    const final = { ...ongoing, idempotencyKey: 'final', terminal: true }
    const result = await writer.publish(root, journal, final, active)
    expect(result).toHaveProperty('ok', true)
    await journal.close()
    journal = await open()
    expect(await writer.publish(root, journal, final, active)).toEqual(result)
    expect(await writer.publish(root, journal, { ...final, idempotencyKey: 'second' }, active)).toEqual({
      reason: 'conflict'
    })
  })

  it('verweigert fremde Absender, Widerruf, unbekannte Versionen und beschädigte Journalzeilen', async () => {
    const forged = { ...input, from: 'agent:fake' }
    expect(await writer.publish(root, journal, forged, active)).toEqual({
      reason: 'invalid-fields'
    })
    expect(await writer.publish(root, journal, input, rejected)).toEqual({ reason: 'unauthorized' })
    const saved = await publish()
    const path = join(root, '.minimap', 'chats', saved.threadId, 'thread.md')
    const original = await readFile(path, 'utf8')
    await writeFile(path, original.replace('schema_version: 2', 'schema_version: 99'))
    const next = { ...input, threadId: saved.threadId, idempotencyKey: 'next' }
    expect(await writer.publish(root, journal, next, active)).toEqual({ reason: 'invalid-fields' })
    expect(await readdir(join(root, '.minimap', 'chats', saved.threadId))).toHaveLength(2)
    expect(await writer.publish(root, { ...journal, lines: ['{}'] }, next, active)).toEqual({ reason: 'damaged' })
  })

  it('behält beim Umbenennen fremde Felder und schreibt aus V1-Aufrufen keine V1-Absender in V2', async () => {
    const saved = await publish()
    const folder = join(root, '.minimap', 'chats', saved.threadId)
    const file = join(folder, 'thread.md')
    const text = await readFile(file, 'utf8')
    await writeFile(file, text.replace('schema_version: 2', 'schema_version: 2\ncustom: keep'))
    expect(
      await writer.change(root, { threadId: saved.threadId, change: { kind: 'rename', title: 'Anderer Titel' } })
    ).toHaveProperty('ok', true)
    const changed = await readFile(file, 'utf8')
    expect(changed).toContain('schema_version: 2')
    expect(changed).toContain('custom: keep')
    const sent = await writer.send(root, { ...input, threadId: saved.threadId })
    if ('reason' in sent) throw new Error(sent.reason)
    expect(readMessage(await readFile(join(folder, sent.id + '.md'), 'utf8'))).toMatchObject({
      from: 'human:owner',
      schemaVersion: 2
    })
  })
  it('erkennt den Widerruf während der Reservierung vor dem Anlegen des Ordners', async () => {
    let allowed = true
    const delayed: InboxJournal = {
      ...journal,
      async append(line) {
        const result = await journal.append(line)
        allowed = false
        return result
      }
    }
    expect(await writer.publish(root, delayed, input, async () => allowed)).toEqual({ reason: 'unauthorized' })
    expect(await readdir(root)).toEqual([])
  })
})
