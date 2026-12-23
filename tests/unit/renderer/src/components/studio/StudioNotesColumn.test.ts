import { flushPromises } from '@vue/test-utils'
import { effectScope } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import StudioNotesColumn from '@src/renderer/src/components/studio/StudioNotesColumn.vue'
import StudioSidebarTabs from '@src/renderer/src/components/studio/StudioSidebarTabs.vue'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { useStudioAnchoringStore } from '@src/renderer/src/stores/studio-anchoring'
import { browser } from '@src/shared/contract/browser'
import { emptyGuest } from '@src/shared/browser'
import { useViewStore } from '@src/renderer/src/stores/view'
import { emptyNotes, type NoteEntry } from '@src/shared/studio/note'
import type { TargetMatch } from '@src/shared/studio/reanchor'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const proto = 'pr-01m9fh5nt0garhjtdh'

function note(id: string, fields: Partial<Extract<NoteEntry, { kind: 'editable' }>> = {}): NoteEntry {
  return {
    kind: 'editable',
    file: `${id}.md`,
    version: `v-${id}`,
    id,
    prototype: proto,
    createdAt: '2026-12-11T09:00:00Z',
    revision: 1,
    route: '/kunden',
    viewport: { width: 1440, height: 900 },
    review: 'open',
    comment: `Text ${id}`,
    ...fields
  }
}

const open = note('an-01m9j631vryj1tbam6', { revision: 2, targets: [{ role: 'button', name: '+ Neu' }] })
const review = note('an-01m9j6fccr5vx1ywcy', { createdAt: '2026-12-11T10:00:00Z', review: 'in-review' })
const done = note('an-01m9j724zga7v0yajd', { createdAt: '2026-12-11T11:00:00Z', review: 'resolved', comment: 'Fertig' })
const newer: NoteEntry = {
  kind: 'newer',
  file: 'an-01m9j9a1b2c3d4e5f6.md',
  version: 'v',
  schemaVersion: 2,
  id: 'an-01m9j9a1b2c3d4e5f6',
  prototype: proto,
  createdAt: '2026-12-11T12:00:00Z',
  route: '/kunden',
  comment: 'Export verschieben'
}

async function mountColumn(component: typeof StudioNotesColumn | typeof StudioSidebarTabs = StudioNotesColumn) {
  const { wrapper, api } = mountWithApp(component, { attach: true })
  mounted = wrapper
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  await useBrowserTabsStore().openTab(
    { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' },
    { prototypeId: proto }
  )
  const store = useStudioNotesStore()
  store.snapshot = {
    ...emptyNotes(1),
    notes: [open, review, done, newer],
    problems: [{ file: 'an-01m9ja00000000000a.md', reason: 'conflicted' }]
  }
  await flushPromises()
  return { wrapper, store, api }
}

describe('Spalte „Rückmeldungen“ (design-studio/15, C10)', () => {
  it('zeigt Nummer, Kommentar und Status als Wort; „Zur Prüfung“ in Akzentfarbe, eine neuere Fassung nur lesbar', async () => {
    const { wrapper } = await mountColumn()
    expect(wrapper.find('h2').text()).toBe('Rückmeldungen (3)')
    const rows = wrapper.findAll('[data-note-row]')
    expect(rows.map((row) => row.find('.no').text())).toEqual(['01', '02', '04'])
    expect(rows[0]!.text()).toContain('offen')
    expect(rows[0]!.text()).toContain('r2')
    expect(rows[1]!.find('[data-review]').text()).toBe('zur Prüfung')
    expect(rows[1]!.find('[data-review]').classes()).toContain('review-in-review')
    expect(rows[2]!.text()).toContain('Mit neuerer Version gespeichert')
    expect(rows[2]!.find('input').attributes('disabled')).toBeDefined()
  })

  it('filtert nach Erledigt und Suche und nennt ausgeblendete Häkchen', async () => {
    const { wrapper, store } = await mountColumn()
    await wrapper.findAll('[data-note-row] input')[0]!.setValue(true)
    expect(store.selection).toEqual([open.id])
    await wrapper.find('[data-notes-status]').setValue('done')
    expect(wrapper.findAll('[data-note-row]').map((row) => row.find('.text').text())).toEqual(['Fertig'])
    expect(wrapper.text()).toContain('1 gewählt, ausgeblendet')
    await wrapper.find('[data-notes-status]').setValue('all')
    await wrapper.find('[data-notes-search]').setValue('nichts')
    expect(wrapper.text()).toContain('Keine passenden Rückmeldungen')
  })

  it('eine Datei mit Konfliktmarken steht als „Konflikt in der Datei“ mit „Im Editor öffnen“, die übrigen bleiben', async () => {
    const { wrapper } = await mountColumn()
    const problem = wrapper.find('[data-note-problem-file]')
    expect(problem.text()).toContain('Konflikt in der Datei')
    expect(problem.text()).toContain('Im Editor öffnen')
    expect(wrapper.findAll('[data-note-row]')).toHaveLength(3)
  })

  it('Klick auf eine Rückmeldung öffnet den Editor; „Inzwischen geändert · r3“ zeigt den aktuellen Text', async () => {
    const { wrapper, store } = await mountColumn()
    await wrapper.findAll('[data-note-row]')[0]!.trigger('click')
    expect(wrapper.find('[data-note-editor] h2').text()).toBe('Rückmeldung 01 bearbeiten')
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe(open.comment)
    store.conflict = { kind: 'changed', version: 'v2', revision: 3, comment: 'Fremd.' }
    await flushPromises()
    const conflict = wrapper.find('[data-note-conflict]')
    expect(conflict.text()).toContain('Inzwischen geändert · r3')
    expect(conflict.text()).toContain('Fremd.')
    expect(conflict.text()).toContain('Aktuellen Stand laden')
    expect(conflict.text()).toContain('Als neue Rückmeldung speichern')
    // Ein Licht (C10): „Als neue Rückmeldung speichern“ ist primär, „Speichern“ ist aus.
    expect(conflict.findAll('.primary').map((button) => button.text())).toEqual(['Als neue Rückmeldung speichern'])
    const save = wrapper.find('[data-note-save]')
    expect(save.classes()).not.toContain('primary')
    expect(save.attributes('disabled')).toBeDefined()
    store.conflict = { kind: 'gone' }
    store.problem = 'locked'
    await flushPromises()
    expect(wrapper.find('[data-note-conflict]').text()).toContain('Inzwischen gelöscht')
    expect(wrapper.find('[data-note-conflict]').text()).toContain('Wiederherstellen')
    expect(wrapper.find('[data-note-problem]').text()).toBe('Gesperrt')
  })
})

describe('Tastatur im Editor einer Rückmeldung (design-studio/15)', () => {
  it('speichert mit Strg+Enter, bricht mit Escape ab und lässt andere Tasten durch', async () => {
    const { wrapper, store } = await mountColumn()
    await wrapper.findAll('[data-note-row]')[0]!.trigger('click')
    const save = vi.spyOn(store, 'save').mockResolvedValue()
    const cancel = vi.spyOn(store, 'cancel')
    const field = wrapper.get('[data-note-editor] textarea')
    await field.trigger('keydown', { key: 'Enter' })
    await field.trigger('keydown', { key: 'x', ctrlKey: true })
    expect(save).not.toHaveBeenCalled()
    await field.trigger('keydown', { key: 'Enter', ctrlKey: true })
    await field.trigger('keydown', { key: 'Enter', metaKey: true })
    expect(save).toHaveBeenCalledTimes(2)
    await field.trigger('keydown', { key: 'Escape' })
    expect(cancel).toHaveBeenCalledTimes(1)
  })
})

describe('Zustand der Ziele nach dem Wiederfinden (design-studio/19, C05)', () => {
  const box = { x: 1, y: 2, width: 3, height: 4 }
  const targets = [
    { role: 'button', name: '+ Neu' },
    { role: 'combobox', name: 'Status' },
    { role: 'link', name: 'Berichte' },
    { role: 'heading', name: 'Kunden' }
  ]
  const group = note('an-01m9j631vryj1tbam6', { revision: 2, targets })
  const candidate = (backendNodeId: number, name: string) => ({ backendNodeId, role: 'combobox', name, score: 60, box })

  async function mountFound() {
    const mountedColumn = await mountColumn()
    const tabs = useBrowserTabsStore()
    tabs.follow()
    mountedColumn.api.emit('browser.snapshotChanged', {
      seq: 1,
      guest: { ...emptyGuest(tabs.activeId!), documentEpoch: 1, url: 'http://localhost:5173/kunden' }
    })
    mountedColumn.store.snapshot = { ...emptyNotes(2), notes: [group] }
    useStudioAnchoringStore().found = {
      tabId: tabs.activeId!,
      documentEpoch: 1,
      byNote: new Map([
        [
          group.id!,
          [
            { state: 'attached', hidden: false, candidates: [{ ...candidate(1, '+ Neu'), role: 'button' }] },
            { state: 'ambiguous', hidden: false, candidates: [candidate(2, 'Status'), candidate(3, 'Region')] },
            {
              state: 'attached',
              hidden: true,
              candidates: [{ backendNodeId: 4, role: 'link', name: 'Berichte', score: 95 }]
            },
            { state: 'missing', hidden: false, candidates: [] }
          ]
        ]
      ])
    }
    await flushPromises()
    return mountedColumn
  }

  it('die Zeile nennt den Zustand der Gruppe, der Editor den Zustand je Ziel als Wort', async () => {
    const { wrapper } = await mountFound()
    expect(wrapper.find('[data-note-row]').text()).toContain('mehrdeutig')
    await wrapper.find('[data-note-row]').trigger('click')
    const rows = wrapper.findAll('[data-note-targets] li[data-target-state]')
    expect(rows.map((row) => row.attributes('data-target-state'))).toEqual([
      'attached',
      'ambiguous',
      'hidden',
      'missing'
    ])
    expect(rows.map((row) => row.find('.word').text())).toEqual(['gefunden', 'mehrdeutig', 'verborgen', 'fehlt'])
    expect(rows[1]!.findAll('[data-candidate]').map((button) => button.text())).toEqual([
      'Auswahl „Status“',
      'Auswahl „Region“'
    ])
  })

  it('ein Kandidat wird zugeordnet: frischer Anker, Ziele als neue Revision gegen den gelesenen Stand', async () => {
    const { wrapper, api } = await mountFound()
    await wrapper.find('[data-note-row]').trigger('click')
    api.browser.pickNode.mockResolvedValue({
      backendNodeId: 3,
      documentEpoch: 1,
      box,
      anchor: {
        route: '/kunden',
        viewport: { width: 1440, height: 900 },
        tag: 'select',
        role: 'combobox',
        name: 'Region',
        classes: [],
        ancestors: [],
        path: [],
        box,
        styles: {},
        keys: []
      }
    })
    api.studioNotes.change.mockResolvedValue({ ok: true, version: 'v-neu', revision: 3 })
    await wrapper.findAll('[data-candidate]')[1]!.trigger('click')
    await flushPromises()
    expect(api.browser.pickNode).toHaveBeenCalledWith(expect.objectContaining({ documentEpoch: 1, backendNodeId: 3 }))
    expect(api.studioNotes.change).toHaveBeenCalledWith(
      expect.objectContaining({
        id: group.id,
        version: group.version,
        targets: [targets[0], expect.objectContaining({ name: 'Region' }), targets[2], targets[3]]
      })
    )
  })

  // agent-driven-interactions/63, Kriterium 5: Nach der Übernahme einer neuen Fassung lädt die Nutzeransicht ein
  // neues Dokument. Trifft die Markierung dort mehrere Elemente, steht sie als „mehrdeutig“ ohne Marker da.
  it('eine Markierung, die in der neuen Fassung nicht mehr eindeutig ist, steht als „mehrdeutig“ ohne Marker', async () => {
    const mountedColumn = await mountColumn()
    const tabs = useBrowserTabsStore()
    const anchoring = useStudioAnchoringStore()
    tabs.follow()
    const single = note('an-01m9j631vryj1tbam6', { revision: 2, targets: [targets[1]!] })
    const unique: TargetMatch[] = [{ state: 'attached', hidden: false, candidates: [candidate(2, 'Status')] }]
    const twice: TargetMatch[] = [
      { state: 'ambiguous', hidden: false, candidates: [candidate(2, 'Status'), candidate(5, 'Status')] }
    ]
    const answers = [unique, twice]
    mountedColumn.api.answer(browser.reanchor, () => answers.shift() ?? [])
    const scope = effectScope()
    scope.run(() => anchoring.follow())
    mountedColumn.store.snapshot = { ...emptyNotes(2), notes: [single] }
    const showVersion = async (documentEpoch: number) => {
      mountedColumn.api.emit('browser.snapshotChanged', {
        seq: documentEpoch,
        guest: { ...emptyGuest(tabs.activeId!), documentEpoch, url: 'http://localhost:5173/kunden' }
      })
      await new Promise((resolve) => setTimeout(resolve, 250))
      await flushPromises()
    }
    const row = () => mountedColumn.wrapper.get('[data-note-row]').text()
    // Fassung 1: eindeutig gefunden, mit Marker.
    await showVersion(1)
    expect(row()).toContain('Ziel gefunden')
    expect([...anchoring.markers.keys()]).toEqual([single.id])
    // Fassung 2 übernommen, neues Dokument: dieselbe Markierung trifft zwei Elemente.
    await showVersion(2)
    expect(mountedColumn.api.browser.reanchor).toHaveBeenLastCalledWith(expect.objectContaining({ documentEpoch: 2 }))
    expect(row()).toContain('mehrdeutig')
    expect(row()).not.toContain('Ziel gefunden')
    expect(anchoring.markers.size).toBe(0)
    scope.stop()
  })
})

describe('Rechte Leiste mit Reitern bei 1030 px (N6)', () => {
  it('Reiter „Chat“ und „Rückmeldungen (n)“; Pfeiltaste wechselt', async () => {
    const { wrapper, store } = await mountColumn(StudioSidebarTabs)
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
    useSidebarStore().windowWidth = 1030
    useSidebarStore().setCollapsed(true)
    useDrawerStore().revealRight()
    await useViewStore().navigate([{ type: 'park' }, { type: 'page', kind: 'studio' }])
    await flushPromises()
    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map((tab) => tab.text())).toEqual(['Chat', 'Rückmeldungen (3)'])
    expect(tabs[0]!.attributes('aria-selected')).toBe('true')
    await wrapper.find('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' })
    expect(store.sidebarTab).toBe('notes')
    // Der Reiter zeigt die Spalte ohne eigenen Kopf; die Zahl trägt der Reiter.
    expect(wrapper.find('[data-notes-scope]').exists()).toBe(true)
    expect(wrapper.find('.column-head').exists()).toBe(false)
  })
})

it('zeigt beim gescheiterten Verwerfen den Fehler und bietet einen neuen Versuch an', async () => {
  const { wrapper, api } = await mountColumn()
  await wrapper.findAll('[data-note-row]')[0]!.trigger('click')
  api.answer(browser.save, () => false)
  await wrapper.get('textarea').trigger('keydown', { key: 'Escape' })
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toContain('nicht verworfen')
  api.answer(browser.save, () => true)
  await wrapper.get('[data-note-discard]').trigger('click')
  await flushPromises()
  expect(wrapper.find('[data-note-editor]').exists()).toBe(false)
})
