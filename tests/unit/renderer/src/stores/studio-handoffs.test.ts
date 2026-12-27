import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, type EffectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { studioHandoffs } from '@src/shared/contract/studio-handoffs'
import { studioNotes } from '@src/shared/contract/studio-notes'
import { sessions as sessionsContract } from '@src/shared/contract/sessions'
import { emptyHandoffs, type HandoffRecord } from '@src/shared/studio/handoff'
import { emptyStudio } from '@src/shared/studio/model'
import { emptyNotes, type NoteEntry } from '@src/shared/studio/note'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioHandoffsStore } from '@src/renderer/src/stores/studio-handoffs'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'
import { session } from '../../../builders'
import type { FakeApi } from '../../../fake-api'

const proto = 'pr-01m9fh5nt0garhjtdh'
const first = 'an-01m9j631vryj1tbam6'
const handoff = 'ho-01m9k10000000000aa'
const other = 'ho-01m9k10000000000bb'
const kunde = sid('kunde')

const note = (id: string, createdAt: string): NoteEntry => ({
  kind: 'editable',
  file: `${id}.md`,
  version: `v-${id}`,
  id,
  prototype: proto,
  createdAt,
  revision: 2,
  route: '/kunden',
  viewport: { width: 1440, height: 900 },
  review: 'open',
  targets: [{ role: 'button', name: '+ Neu' }],
  comment: 'Beschriftung ausschreiben.'
})

const record = (fields: Partial<HandoffRecord> = {}): HandoffRecord => ({
  id: handoff,
  prototype: proto,
  session: kunde,
  notes: [first],
  state: 'waiting',
  path: `.minimap/studio/handoffs/${handoff}.md`,
  where: 'window',
  updatedAt: '2026-12-12T10:00:00.000Z',
  ...fields
})

let api: FakeApi
let scope: EffectScope

beforeEach(async () => {
  api = fakeApi()
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  api.answer(studioNotes.show, () => undefined)
  api.answer(studioHandoffs.show, () => undefined)
  setActivePinia(createPinia())
  useStudioStore().snapshot = {
    ...emptyStudio(1),
    prototypes: [
      {
        kind: 'editable',
        file: `${proto}.json`,
        version: 'v',
        id: proto,
        name: 'Kundenliste',
        createdAt: '2026-12-11T09:00:00.000Z',
        source: { kind: 'file', path: 'web/kunden.html' },
        openNotes: 1,
        session: kunde
      }
    ]
  }
  useSessionsStore().sessions = [session({ id: 'kunde', location: 'app', status: 'running' })]
  scope = effectScope()
  scope.run(() => {
    useStudioNotesStore().follow()
    useStudioHandoffsStore().follow()
  })
  api.emit('studioNotes.snapshot', { ...emptyNotes(1), notes: [note(first, '2026-12-11T09:14:03Z')] })
  useStudioStore().open(proto)
  await flushPromises()
  useStudioNotesStore().toggle(first)
})

afterEach(() => scope.stop())

describe('Auftrag in der Oberfläche (design-studio/17)', () => {
  it('die ID entsteht einmal beim Öffnen der Vorschau; Doppelklick auf „Einreihen“ ruft den Hauptprozess einmal', async () => {
    const store = useStudioHandoffsStore()
    store.open()
    const id = store.preview!.id
    expect(id).toMatch(/^ho-[0-9a-z]{18}$/)
    expect(store.preview!.instruction).toBe('Überarbeite Kundenliste nach diesen Rückmeldungen.')
    expect(store.action).toBe('enqueue')
    api.answer(studioHandoffs.send, () => ({ ok: true, state: 'waiting' }))
    await Promise.all([store.send(), store.send()])
    expect(api.studioHandoffs.send).toHaveBeenCalledTimes(1)
    expect(api.studioHandoffs.send).toHaveBeenCalledWith({
      id,
      prototype: proto,
      session: kunde,
      instruction: 'Überarbeite Kundenliste nach diesen Rückmeldungen.',
      items: [{ note: first, version: `v-${first}`, no: '01' }]
    })
    expect(store.preview).toBeUndefined()
    expect(useStudioNotesStore().selection).toEqual([])
  })

  it('eine Ablehnung bleibt in der Vorschau, mit derselben ID', async () => {
    const store = useStudioHandoffsStore()
    store.open()
    const id = store.preview!.id
    api.answer(studioHandoffs.send, () => ({ reason: 'queued' }))
    await store.send()
    expect(store.problem).toBe('queued')
    expect(store.preview?.id).toBe(id)
  })

  it('„Zugewiesen“ und die Zeile über der Liste kommen aus dem Zustelljournal', async () => {
    const store = useStudioHandoffsStore()
    api.emit('studioHandoffs.snapshot', { ...emptyHandoffs(1), handoffs: [record()] })
    await flushPromises()
    expect(store.assigned.has(first)).toBe(true)
    expect(store.strip).toMatchObject({ id: handoff, word: 'waiting', strong: true, actions: ['hold'] })
    api.emit('studioHandoffs.snapshot', { ...emptyHandoffs(2), handoffs: [record({ state: 'held' })] })
    await flushPromises()
    expect(store.assigned.has(first)).toBe(false)
    expect(store.strip).toMatchObject({ word: 'held', actions: ['discard', 'deliver'] })
  })

  it('an einer beendeten Session: „Fortsetzen und senden“ setzt fort und stellt dann zu', async () => {
    useSessionsStore().sessions = [session({ id: 'kunde', location: 'nowhere', status: 'ended' })]
    const store = useStudioHandoffsStore()
    api.emit('studioHandoffs.snapshot', { ...emptyHandoffs(1), handoffs: [record()] })
    await flushPromises()
    expect(store.strip).toMatchObject({ word: 'ended', actions: ['discard', 'resume'] })
    api.answer(sessionsContract.resume, () => ({ outcome: 'resumed' }))
    api.answer(studioHandoffs.deliver, () => ({ ok: true, state: 'waiting' }))
    await store.resumeAndSend(handoff)
    expect(api.sessions.resume).toHaveBeenCalledWith(kunde)
    expect(api.studioHandoffs.deliver).toHaveBeenCalledWith({ id: handoff })
  })

  it('ein neues Ergebnis lädt die Vorschau des Prototyps einmal neu, der erste Stand nicht (design-studio/18)', async () => {
    api.browser.navigate.mockResolvedValue({ documentEpoch: 2 })
    const reviewed = record({ state: 'sent', reviewed: [first] })
    api.emit('studioHandoffs.snapshot', { ...emptyHandoffs(1), handoffs: [reviewed] })
    await flushPromises()
    expect(api.browser.navigate).not.toHaveBeenCalled()
    api.emit('studioHandoffs.snapshot', {
      ...emptyHandoffs(2),
      handoffs: [record({ id: other, state: 'sent' }), reviewed]
    })
    await flushPromises()
    expect(api.browser.navigate).not.toHaveBeenCalled()
    const later = record({ id: other, state: 'sent', reviewed: [first] })
    api.emit('studioHandoffs.snapshot', { ...emptyHandoffs(3), handoffs: [later, reviewed] })
    await flushPromises()
    expect(api.browser.navigate).toHaveBeenCalledTimes(1)
    expect(api.browser.navigate).toHaveBeenCalledWith(expect.objectContaining({ action: { kind: 'reload' } }))
    api.emit('studioHandoffs.snapshot', { ...emptyHandoffs(4), handoffs: [later, reviewed] })
    await flushPromises()
    expect(api.browser.navigate).toHaveBeenCalledTimes(1)
  })
})
