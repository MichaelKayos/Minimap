import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, type EffectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { browser } from '@src/shared/contract/browser'
import { studioNotes } from '@src/shared/contract/studio-notes'
import { emptyGuest } from '@src/shared/browser'
import type { MarkedElement } from '@src/shared/browser-marking'
import { emptyNotes, type NoteEntry } from '@src/shared/studio/note'
import type { AnchorFacts, TargetMatch } from '@src/shared/studio/reanchor'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useStudioAnchoringStore } from '@src/renderer/src/stores/studio-anchoring'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { fakeApi } from '../../../api-module'

const proto = 'pr-01m9fh5nt0garhjtdh'
const known = 'an-01m9j631vryj1tbam6'
const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } as const
const box = { x: 10, y: 20, width: 80, height: 32 }

const stored: NoteEntry = {
  kind: 'editable',
  file: `${known}.md`,
  version: 'v1',
  id: known,
  prototype: proto,
  createdAt: '2026-12-11T09:14:03Z',
  revision: 2,
  route: '/kunden',
  viewport: { width: 1440, height: 900 },
  review: 'open',
  targets: [
    { role: 'button', name: '+ Neu', testId: 'create-customer' },
    { role: 'link', name: 'Details' }
  ],
  pageKeys: ['create-customer'],
  comment: 'Alt.'
}

const marked: MarkedElement = {
  backendNodeId: 12,
  documentEpoch: 1,
  box,
  anchor: {
    route: '/kunden',
    viewport: { width: 1440, height: 900 },
    tag: 'a',
    role: 'link',
    name: 'Details',
    classes: [],
    ancestors: [{ role: 'row', name: '', key: 'row-KA-103' }],
    path: ['td', 'tr', 'tbody'],
    box,
    styles: {},
    keys: ['create-customer', 'row-KA-103']
  }
}

const candidate = (backendNodeId: number) => ({ backendNodeId, role: 'link', name: 'Details', score: 60, box })
const answer: TargetMatch[] = [
  { state: 'attached', hidden: false, candidates: [{ ...candidate(3), role: 'button', name: '+ Neu', score: 100 }] },
  { state: 'ambiguous', hidden: false, candidates: [candidate(12), candidate(13)] }
]

let scope: EffectScope
let api: ReturnType<typeof fakeApi>
let asked: { documentEpoch: number; anchors: AnchorFacts[] }[]

async function emitGuest(documentEpoch: number, url = 'http://localhost:5173/kunden?x=1'): Promise<void> {
  const tabs = useBrowserTabsStore()
  api.emit('browser.snapshotChanged', {
    seq: documentEpoch * 10,
    guest: { ...emptyGuest(tabs.activeId!), documentEpoch, url }
  })
  await vi.advanceTimersByTimeAsync(200)
  await flushPromises()
}

beforeEach(async () => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  api = fakeApi()
  asked = []
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  api.answer(studioNotes.show, () => undefined)
  api.answer(browser.reanchor, (input) => {
    asked.push(input)
    return answer
  })
  const tabs = useBrowserTabsStore()
  scope = effectScope()
  scope.run(() => tabs.follow())
  await tabs.openTab(dev, { prototypeId: proto })
  scope.run(() => useStudioNotesStore().follow())
  scope.run(() => useStudioAnchoringStore().follow())
  api.emit('studioNotes.snapshot', { ...emptyNotes(1), notes: [stored] })
  await emitGuest(1)
})

afterEach(() => {
  scope.stop()
  vi.useRealTimers()
})

describe('Ziele wiederfinden (design-studio/19)', () => {
  it('sucht die Ziele der Seite nach einem neuen Dokument, gebündelt, und ordnet die Antwort je Rückmeldung zu', async () => {
    const store = useStudioAnchoringStore()
    expect(asked).toHaveLength(1)
    expect(asked[0]).toMatchObject({ documentEpoch: 1 })
    expect(asked[0]?.anchors.map((anchor) => [anchor.role, anchor.route, anchor.pageKeys])).toEqual([
      ['button', '/kunden', ['create-customer']],
      ['link', '/kunden', ['create-customer']]
    ])
    expect(store.matchesOf(known)?.map((item) => item.state)).toEqual(['attached', 'ambiguous'])
    expect([...store.markers]).toEqual([[known, box]])
    await emitGuest(2)
    expect(asked).toHaveLength(2)
    expect(asked[1]?.documentEpoch).toBe(2)
  })

  it('ein Ergebnis gilt nur für sein Dokument; eine andere Route sucht nichts', async () => {
    const store = useStudioAnchoringStore()
    api.answer(browser.reanchor, () => ({ reason: 'stale-document' as const }))
    await emitGuest(3)
    expect(store.matchesOf(known)).toBeUndefined()
    api.answer(browser.reanchor, (input) => {
      asked.push(input)
      return []
    })
    await emitGuest(4, 'http://localhost:5173/berichte')
    expect(asked.at(-1)?.documentEpoch).not.toBe(4)
    expect(store.byNote.size).toBe(0)
  })

  it('Zuordnen eines Kandidaten: frischer Anker, neue Revision gegen den gelesenen Stand, der Entwurf folgt', async () => {
    const store = useStudioAnchoringStore()
    const notes = useStudioNotesStore()
    const changes: unknown[] = []
    api.answer(browser.pickNode, () => marked)
    api.answer(studioNotes.change, (input) => {
      changes.push(input)
      return { ok: true as const, version: 'v2', revision: 3 }
    })
    notes.edit(known)
    await store.assign(known, 1, candidate(12))
    expect(changes).toEqual([
      expect.objectContaining({
        id: known,
        version: 'v1',
        targets: [
          stored.targets![0],
          expect.objectContaining({ role: 'link', name: 'Details', path: 'tbody > tr > td > a', confirmed: true })
        ],
        pageKeys: ['create-customer', 'row-KA-103']
      })
    ])
    expect(notes.draftNote).toMatchObject({ baseVersion: 'v2', baseRevision: 3, targets: expect.any(Array) })
    expect(store.problem).toBeUndefined()
  })

  it('eine Ablehnung nennt ihren Grund; antwortet die Seite nicht, „unavailable“', async () => {
    const store = useStudioAnchoringStore()
    api.answer(browser.pickNode, () => ({ reason: 'stale-document' as const }))
    await store.assign(known, 1, candidate(12))
    expect(store.problem).toBe('unavailable')
    api.answer(browser.pickNode, () => marked)
    api.answer(studioNotes.change, () => ({
      reason: 'changed' as const,
      current: { version: 'v9', revision: 9, comment: 'Fremd' }
    }))
    await store.assign(known, 1, candidate(12))
    expect(store.problem).toBe('changed')
  })
})
