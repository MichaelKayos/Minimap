import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import NoteMarkers from '@src/renderer/src/components/browser/NoteMarkers.vue'
import { useBrowserMarkingStore } from '@src/renderer/src/stores/browser-marking'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { emptyGuest } from '@src/shared/browser'
import { emptyNotes, type NoteEntry, type NoteReview } from '@src/shared/studio/note'
import type { TargetMatch } from '@src/shared/studio/reanchor'
import { useStudioAnchoringStore } from '@src/renderer/src/stores/studio-anchoring'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const proto = 'pr-01m9fh5nt0garhjtdh'
const page = { viewport: { width: 1440, height: 900 }, scroll: { x: 0, y: 100 } }
const note = (id: string, review: NoteReview): NoteEntry => ({
  kind: 'editable',
  file: `${id}.md`,
  version: 'v',
  id,
  prototype: proto,
  createdAt: '2026-12-11T09:00:00Z',
  revision: 1,
  route: '/kunden',
  viewport: { width: 1440, height: 900 },
  review,
  targets: [{ role: 'button', name: '+ Neu', box: { x: 100, y: 300, width: 80, height: 32 } }],
  comment: 'Text'
})

async function mountMarkers() {
  const { wrapper, api } = mountWithApp(NoteMarkers, { props: { page }, attach: true })
  mounted = wrapper
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  await useBrowserTabsStore().openTab(
    { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' },
    { prototypeId: proto }
  )
  const store = useStudioNotesStore()
  store.snapshot = { ...emptyNotes(1), notes: [note('an-01m9j631vryj1tbam6', 'in-review')] }
  const tabId = useBrowserTabsStore().activeId!
  useBrowserTabsStore().follow()
  api.emit('browser.snapshotChanged', {
    seq: 1,
    guest: { ...emptyGuest(tabId), documentEpoch: 1, url: 'http://localhost:5173/kunden' }
  })
  found(tabId, { state: 'attached', hidden: false })
  await flushPromises()
  return { wrapper, store, tabId }
}

/** Das Ziel der Rückmeldung, wie die Suche es auf dem Dokument fand (design-studio/19). */
function found(
  tabId: string,
  match: Pick<TargetMatch, 'state' | 'hidden'>,
  box = { x: 100, y: 300, width: 80, height: 32 }
) {
  const candidates = [{ backendNodeId: 5, role: 'button', name: '+ Neu', score: 100, ...(!match.hidden && { box }) }]
  useStudioAnchoringStore().found = {
    tabId,
    documentEpoch: 1,
    byNote: new Map([['an-01m9j631vryj1tbam6', [{ ...match, candidates }]]])
  }
}

describe('Marker der Rückmeldungen über dem eingefrorenen Bild (design-studio/15)', () => {
  it('zeigt die Nummer der Spalte, „Zur Prüfung“ umrandet, und Klick zeigt die Rückmeldung in der Spalte', async () => {
    const { wrapper, store } = await mountMarkers()
    const marker = wrapper.get('[data-note-marker]')
    expect(marker.text()).toBe('01')
    expect(marker.classes()).toContain('review')
    expect(marker.attributes('style')).toContain('top: 22.2')
    store.columnClosed = true
    await marker.trigger('click')
    expect(store.columnClosed).toBe(false)
    expect(store.current).toBe('an-01m9j631vryj1tbam6')
  })

  it('gedämpft und durchlässig, solange etwas gewählt ist', async () => {
    const { wrapper } = await mountMarkers()
    useBrowserMarkingStore().area = { x: 0, y: 0, width: 10, height: 10 }
    await flushPromises()
    expect(wrapper.get('[data-note-markers]').classes()).toContain('selecting')
  })

  it('am wiedergefundenen Ziel; Vorschlag und verborgenes Ziel ohne Marker (design-studio/19, S13)', async () => {
    const { wrapper, tabId } = await mountMarkers()
    found(tabId, { state: 'attached', hidden: false }, { x: 700, y: 550, width: 40, height: 20 })
    await flushPromises()
    expect(wrapper.get('[data-note-marker]').attributes('style')).toContain('left: 51.3')
    found(tabId, { state: 'suggested', hidden: false })
    await flushPromises()
    expect(wrapper.find('[data-note-marker]').exists()).toBe(false)
    found(tabId, { state: 'attached', hidden: true })
    await flushPromises()
    expect(wrapper.find('[data-note-marker]').exists()).toBe(false)
  })
})
