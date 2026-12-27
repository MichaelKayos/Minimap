import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { describe, it, expect } from 'vitest'
import { safeParse } from 'valibot'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'
import { defaultDeliverySettings, type DeliverySnapshot } from '@src/shared/agent-inbox/delivery'
import { initialMemory, changeMemory, inboxMemory } from '@src/shared/agent-inbox/view-memory'
import { absolutePath, entryPath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeAppData } from '@tests/fakes/app-data'
import { createInboxThreadWriter } from '@src/main/agent-inbox/thread-writer'
import { archiveInactive, archiveEligible } from '@src/main/agent-inbox/inactive'

const now = Date.parse('2027-03-15T12:00:00Z')
const source = message(7, {
  kind: 'status',
  expectsResponse: false,
  from: 'agent:tester',
  to: ['human:owner'],
  isNew: false
})
const data = snapshot([source])
const row = data.threads[0]!
const base: DeliverySnapshot = {
  revision: 1,
  deliveries: [],
  settings: defaultDeliverySettings,
  pausedThreads: [],
  authStatus: 'unknown',
  journalAvailable: true
}
const memory = { ...initialMemory(), archiveDays: 30 as const, seen: [source.id] }

describe('Ordnung in der Inbox', () => {
  it('prüft den wirklichen Bestand erneut und schreibt nur ein inaktives Thread-Dokument um', async () => {
    const root = absolutePath('/test')
    const path = entryPath('.minimap', 'chats', row.id, 'thread.md')
    const file = entryPath('.minimap', 'chats', row.id, source.id + '.md')
    const text = [
      '---',
      'schema_version: 1',
      'id: ' + row.id,
      'title: Rückfrage',
      'created_at: ' + row.createdAt,
      'created_by: human:owner',
      'participants: [human:owner, agent:tester]',
      '---',
      ''
    ].join('\n')
    const files = memoryFiles({ [path]: text, [file]: 'Nachricht' })
    const result = await files.readText(root, file)
    if ('reason' in result) throw new Error(result.reason)
    const old = '2020-01-01T10:00:00Z'
    const thread = { ...row, createdAt: old, messages: [{ ...source, createdAt: old, fingerprint: result.version }] }
    const view = { ...data, threads: [thread] }
    const act = (visible: string | null) =>
      archiveInactive({
        context: root,
        visible,
        files,
        writer: createInboxThreadWriter(files),
        current: () => view,
        live: () => true,
        data: jsonInbox({ ...fakeAppData(), read: () => ({ ok: true, value: { [root]: memory } }) }),
        delivery: { read: async () => base },
        coordinator: { run: async (context, work) => work({ id: 'local', context, root, checkout: null }) }
      })
    expect(await act(null)).toBe(0)
    await files.writeText(root, path, text.replace(row.createdAt, old), 'any')
    expect(await act(row.id)).toBe(0)
    expect(await act(null)).toBe(1)
    expect(await files.readText(root, path)).toMatchObject({ text: expect.stringContaining('lifecycle: archived') })
    expect(await files.readText(root, file)).toEqual(result)
  })

  it('bewahrt Labels, Ansichten, Hinweise und Anheftungen im selben lokalen Datensatz', () => {
    let state = changeMemory(initialMemory(), { kind: 'pin', id: row.id, pinned: true })
    state = changeMemory(state, { kind: 'notices', value: { enabled: true, kinds: ['question'] } })
    state = changeMemory(state, {
      kind: 'labels',
      id: row.id,
      labels: [{ name: 'Review', accent: 'teal' }, { name: 'Heute' }]
    })
    state = changeMemory(state, {
      kind: 'saved',
      views: [{ name: 'Offen', filter: 'all', search: 'from:tester', label: 'Heute' }]
    })
    const restored = safeParse(inboxMemory, JSON.parse(JSON.stringify(state)))
    expect(restored.success).toBe(true)
    expect(restored.output).toEqual(state)
    expect(state.pinned).toEqual([row.id])
    expect(state.notices?.enabled).toBe(true)
  })
  it('archiviert ohne ausdrückliche Einstellung, bei neuem Eingang und mit Entwurf niemals', () => {
    expect(archiveEligible(row, base, initialMemory(), now, false)).toBe(false)
    expect(archiveEligible(row, base, memory, now, true)).toBe(false)
    expect(archiveEligible(row, base, { ...memory, seen: [] }, now, false)).toBe(false)
    expect(archiveEligible(row, base, memory, Date.parse(source.createdAt), false)).toBe(false)
    expect(archiveEligible(row, base, memory, now, false)).toBe(true)
  })
  it('schließt Pins, pausierte Arbeit, laufende, unklare und unbeantwortete Vorgänge aus', () => {
    expect(archiveEligible(row, base, { ...memory, pinned: [row.id] }, now, false)).toBe(false)
    expect(archiveEligible(row, { ...base, journalAvailable: false }, memory, now, false)).toBe(false)
    expect(archiveEligible(row, { ...base, pausedThreads: [row.id] }, memory, now, false)).toBe(false)
    for (const status of ['queued', 'running', 'uncertain', 'awaiting_approval', 'blocked', 'failed'] as const) {
      const deliveries = [
        { id: uid(4), threadId: row.id, messageId: source.id, recipient: 'tester', status, attempt: 1, updatedAt: 1 }
      ]
      expect(archiveEligible(row, { ...base, deliveries }, memory, now, false)).toBe(false)
    }
    for (const kind of ['question', 'decision_request', 'handoff', 'assignment', 'response'] as const) {
      expect(archiveEligible({ ...row, messages: [{ ...source, kind }] }, base, memory, now, false)).toBe(false)
    }
  })
})
