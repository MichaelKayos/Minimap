import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, type EffectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { browser } from '@src/shared/contract/browser'
import { studioNotes } from '@src/shared/contract/studio-notes'
import { emptyGuest } from '@src/shared/browser'
import type { MarkedElement } from '@src/shared/browser-marking'
import { emptyNotes, type NoteEntry } from '@src/shared/studio/note'
import { useBrowserMarkingStore } from '@src/renderer/src/stores/browser-marking'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { fakeApi } from '../../../api-module'

const proto = 'pr-01m9fh5nt0garhjtdh'
const known = 'an-01m9j631vryj1tbam6'
const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } as const

const element: MarkedElement = {
  backendNodeId: 7,
  documentEpoch: 1,
  box: { x: 10, y: 20, width: 80, height: 32 },
  anchor: {
    route: '/kunden',
    viewport: { width: 1440, height: 900 },
    tag: 'button',
    role: 'button',
    name: '+ Neu',
    testId: 'create-customer',
    classes: [],
    ancestors: [],
    path: ['header', 'main'],
    box: { x: 10, y: 20, width: 80, height: 32 },
    styles: {},
    keys: ['create-customer', 'search']
  }
}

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
  targets: [{ role: 'button', name: '+ Neu' }],
  comment: 'Alt.'
}

let scope: EffectScope

beforeEach(async () => {
  setActivePinia(createPinia())
  const api = fakeApi()
  api.answer(browser.save, () => true)
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  api.answer(studioNotes.show, () => undefined)
  const tabs = useBrowserTabsStore()
  scope = effectScope()
  scope.run(() => tabs.follow())
  await tabs.openTab(dev, { prototypeId: proto })
  api.emit('browser.snapshotChanged', {
    seq: 1,
    guest: { ...emptyGuest(tabs.activeId!), documentEpoch: 1, url: 'http://localhost:5173/kunden?x=1' }
  })
  useBrowserMarkingStore().setSeen({ tabId: tabs.activeId!, documentEpoch: 1, viewport: { width: 1440, height: 900 } })
  scope.run(() => useStudioNotesStore().follow())
  api.emit('studioNotes.snapshot', { ...emptyNotes(1), notes: [stored] })
  await flushPromises()
})

afterEach(() => scope.stop())

function request(kind: 'elements' | 'area'): void {
  const tabs = useBrowserTabsStore()
  const base = { seq: 1, tabId: tabs.activeId!, documentEpoch: 1 }
  useBrowserMarkingStore().commentRequest =
    kind === 'elements'
      ? { ...base, kind, targets: [element] }
      : {
          ...base,
          kind,
          area: { x: 0, y: 10, width: 100, height: 50 },
          capture: {
            captureId: 'cp-01m9k00000000000aa',
            documentEpoch: 1,
            viewport: { width: 1440, height: 900 },
            rect: { x: 0, y: 10, width: 100, height: 50 },
            size: { width: 200, height: 100 },
            scale: 2,
            bytes: 10
          }
        }
}

describe('Rückmeldungen in der Oberfläche (design-studio/15)', () => {
  it('„Kommentar hinzufügen“ öffnet einen Entwurf mit einmal erzeugter ID; Speichern legt mit dieser ID an', async () => {
    const store = useStudioNotesStore()
    request('elements')
    await flushPromises()
    const draft = store.draftNote!
    expect(draft.id).toMatch(/^an-[0-9a-z]{18}$/)
    expect(draft).toMatchObject({ prototype: proto, route: '/kunden', pageKeys: ['create-customer', 'search'] })
    expect(draft.targets).toMatchObject([{ role: 'button', testId: 'create-customer', path: 'main > header > button' }])
    store.setText('Beschriftung ausschreiben.')
    fakeApi().answer(studioNotes.create, () => ({ ok: true, version: 'v9', revision: 1 }))
    await store.save()
    expect(fakeApi().studioNotes.create).toHaveBeenCalledWith(
      expect.objectContaining({ id: draft.id, comment: 'Beschriftung ausschreiben.' })
    )
    expect(store.draft).toBeNull()
    expect(store.ownWrites.get(draft.id)).toMatchObject({ version: 'v9', revision: 1 })
  })

  it('ein zweites Speichern mit derselben ID bekommt exists, und der Entwurf bleibt im Editor und in den App-Daten', async () => {
    const store = useStudioNotesStore()
    request('elements')
    await flushPromises()
    store.setText('Text')
    fakeApi().answer(studioNotes.create, () => ({ reason: 'exists' }))
    await store.save()
    expect(store.problem).toBe('exists')
    expect(store.draft?.text).toBe('Text')
    expect(fakeApi().browser.save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        draft: expect.objectContaining({ text: 'Text', note: expect.objectContaining({ id: store.draftNote!.id }) })
      })
    )
  })

  it('bei changed erscheint der aktuelle Stand; „Aktuellen Stand laden“ übernimmt Text und Stand', async () => {
    const store = useStudioNotesStore()
    store.edit(known)
    expect(store.draftNote).toMatchObject({ editing: true, baseVersion: 'v1', baseRevision: 2 })
    store.setText('Meins.')
    fakeApi().answer(studioNotes.change, () => ({
      reason: 'changed',
      current: { version: 'v2', revision: 3, comment: 'Fremd.' }
    }))
    await store.save()
    expect(fakeApi().studioNotes.change).toHaveBeenCalledWith({ id: known, version: 'v1', comment: 'Meins.' })
    expect(store.conflict).toEqual({ kind: 'changed', version: 'v2', revision: 3, comment: 'Fremd.' })
    expect(store.draft?.text).toBe('Meins.')
    store.loadCurrent()
    expect(store.draft?.text).toBe('Fremd.')
    expect(store.draftNote).toMatchObject({ baseVersion: 'v2', baseRevision: 3 })
  })

  it('„Als neue Rückmeldung speichern“ legt mit neuer ID und demselben Ziel an', async () => {
    const store = useStudioNotesStore()
    store.edit(known)
    store.setText('Meins.')
    fakeApi().answer(studioNotes.create, () => ({ ok: true, version: 'v5', revision: 1 }))
    await store.saveAsNew()
    const input = fakeApi().studioNotes.create.mock.calls[0]![0]
    expect(input.id).not.toBe(known)
    expect(input).toMatchObject({ comment: 'Meins.', targets: [{ role: 'button', name: '+ Neu' }] })
  })

  it('fehlt die Datei: „Inzwischen gelöscht“, „Wiederherstellen“ mit derselben ID und nächster Revision', async () => {
    const store = useStudioNotesStore()
    store.edit(known)
    store.setText('Meins.')
    fakeApi().answer(studioNotes.change, () => ({ reason: 'gone' }))
    await store.save()
    expect(store.conflict).toEqual({ kind: 'gone' })
    fakeApi().answer(studioNotes.restore, () => ({ ok: true, version: 'v3', revision: 3 }))
    await store.restore()
    expect(fakeApi().studioNotes.restore).toHaveBeenCalledWith(
      expect.objectContaining({ id: known, revision: 3, createdAt: stored.createdAt, comment: 'Meins.' })
    )
    expect(store.draft).toBeNull()
  })

  it('hält ein anderes Programm die Datei, steht locked als Grund, und der Entwurf bleibt', async () => {
    const store = useStudioNotesStore()
    store.edit(known)
    fakeApi().answer(studioNotes.change, () => ({ reason: 'locked' }))
    await store.save()
    expect(store.problem).toBe('locked')
    expect(store.draftNote?.id).toBe(known)
  })

  it('Abbrechen löscht die unbenutzte Aufnahme eines Bereichs', async () => {
    const store = useStudioNotesStore()
    request('area')
    await flushPromises()
    expect(store.draftNote).toMatchObject({ area: { x: 0, y: 10, scrollY: 0 }, captureId: 'cp-01m9k00000000000aa' })
    await store.cancel()
    expect(fakeApi().browser.discardCapture).toHaveBeenCalledWith({ captureId: 'cp-01m9k00000000000aa' })
    expect(store.draft).toBeNull()
  })

  it('Bearbeiten zeigt einen offenen Entwurf ohne seine Aufnahme zu verwerfen', async () => {
    const store = useStudioNotesStore()
    request('area')
    await flushPromises()
    const draft = store.draft
    store.columnClosed = true
    store.edit(known)
    expect(store.columnClosed).toBe(false)
    expect(fakeApi().browser.discardCapture).not.toHaveBeenCalled()
    expect(store.draft).toEqual(draft)
    await store.cancel()
    store.edit(known)
    expect(store.draftNote?.id).toBe(known)
  })

  it('ein zweites „Kommentar hinzufügen“ lässt den offenen Entwurf mit Text und Aufnahme stehen', async () => {
    const store = useStudioNotesStore()
    request('area')
    await flushPromises()
    const id = store.draftNote!.id
    store.setText('Abstand prüfen')
    request('elements')
    await flushPromises()
    expect(store.draft?.text).toBe('Abstand prüfen')
    expect(store.draftNote).toMatchObject({ id, captureId: 'cp-01m9k00000000000aa' })
    expect(fakeApi().browser.discardCapture).not.toHaveBeenCalled()
  })

  it('Löschen gegen den Stand des Entwurfs; danach ist der Entwurf der gelöschten Rückmeldung zu', async () => {
    const store = useStudioNotesStore()
    useDialogsStore().confirm = async () => true
    store.edit(known)
    fakeApi().emit('studioNotes.snapshot', { ...emptyNotes(2), notes: [{ ...stored, version: 'v2', revision: 3 }] })
    await flushPromises()
    fakeApi().answer(studioNotes.remove, () => ({ ok: true, version: 'v1', revision: 2 }))
    await store.remove(known)
    expect(fakeApi().studioNotes.remove).toHaveBeenCalledWith({ id: known, version: 'v1' })
    expect(store.draft).toBeNull()
  })

  it('nach dem eigenen „Erledigen“ speichert der offene Entwurf ohne falschen Widerspruch', async () => {
    const store = useStudioNotesStore()
    store.edit(known)
    store.setText('Meins.')
    fakeApi().answer(studioNotes.change, () => ({ ok: true, version: 'v2', revision: 3 }))
    await store.setReview(known, 'resolved')
    expect(store.draftNote).toMatchObject({ baseVersion: 'v2', baseRevision: 3 })
    await store.save()
    expect(fakeApi().studioNotes.change).toHaveBeenLastCalledWith({ id: known, version: 'v2', comment: 'Meins.' })
    expect(store.draft).toBeNull()
  })

  it('bei 1030 px nur im Studio als Reiter der rechten Leiste; ein Entwurf wählt den Reiter „Rückmeldungen“', async () => {
    const store = useStudioNotesStore()
    useSidebarStore().windowWidth = 1030
    useSidebarStore().setCollapsed(true)
    useDrawerStore().revealRight()
    await useViewStore().navigate({ type: 'workspace' })
    expect(store.placement).toBe('sidebar')
    expect(store.inSidebar).toBe(false)
    await useViewStore().navigate([{ type: 'park' }, { type: 'page', kind: 'studio' }])
    expect(store.inSidebar).toBe(true)
    store.edit(known)
    expect(store.sidebarTab).toBe('notes')
    const drawer = useDrawerStore()
    drawer.showGit()
    drawer.dismissGit()
    expect(drawer.rightExpanded).toBe(true)
    expect(store.notesInSidebar).toBe(true)
    expect(store.draft).not.toBeNull()
  })

  it('Löschen nur gegen den gelesenen Stand; changed lässt die Rückmeldung stehen', async () => {
    const store = useStudioNotesStore()
    useDialogsStore().confirm = async () => true
    fakeApi().answer(studioNotes.remove, () => ({
      reason: 'changed',
      current: { version: 'v2', revision: 3, comment: 'x' }
    }))
    await store.remove(known)
    expect(fakeApi().studioNotes.remove).toHaveBeenCalledWith({ id: known, version: 'v1' })
    expect(store.problem).toBe('changed')
  })

  it('Auswahl für den Auftrag: Häkchen in Wahlreihenfolge, nur was es gibt; Filter der Seite mit kanonischer Route', async () => {
    const store = useStudioNotesStore()
    store.toggle(known)
    store.toggle('an-01m9k00000000000zz')
    expect(store.selection).toEqual([known])
    expect(store.place).toEqual({ prototypeId: proto, route: '/kunden' })
    expect(store.visible.map(({ id }) => id)).toEqual([known])
    expect(store.count).toBe(1)
  })

  it('erkennt einen von außen ersetzten eigenen Stand und schreibt „Meine Fassung“ gegen den aktuellen', async () => {
    const store = useStudioNotesStore()
    store.edit(known)
    store.setText('Meins.')
    fakeApi().answer(studioNotes.change, () => ({ ok: true, version: 'v-own', revision: 3 }))
    await store.save()
    fakeApi().emit('studioNotes.snapshot', { ...emptyNotes(2), notes: [{ ...stored, version: 'v-ext', revision: 2 }] })
    await flushPromises()
    expect(store.replaced.has(known)).toBe(true)
    fakeApi().answer(studioNotes.change, () => ({ ok: true, version: 'v-mine', revision: 3 }))
    await store.restoreMine(known)
    expect(fakeApi().studioNotes.change).toHaveBeenLastCalledWith({
      id: known,
      version: 'v-ext',
      comment: 'Meins.',
      review: 'open'
    })
  })
})

describe('Aufnahme einer gespeicherten Rückmeldung (design-studio/14)', () => {
  it('Speichern gibt die Aufnahme des Bereichs mit, damit sie in den App-Daten zur Rückmeldung gehört', async () => {
    const store = useStudioNotesStore()
    request('area')
    await flushPromises()
    store.setText('Abstand prüfen.')
    fakeApi().answer(studioNotes.create, () => ({ ok: true, version: 'v9', revision: 1 }))
    await store.save()
    expect(fakeApi().studioNotes.create).toHaveBeenCalledWith(
      expect.objectContaining({ captureId: 'cp-01m9k00000000000aa' })
    )
    expect(fakeApi().browser.discardCapture).not.toHaveBeenCalled()
  })
})

it('lässt Aufnahme und Auswahl im Chat-Prüftab dem Chat und bewahrt den offenen Studioentwurf', async () => {
  const notes = useStudioNotesStore()
  const tabs = useBrowserTabsStore()
  const first = tabs.activeId
  notes.edit(known)
  notes.setText('Entwurf im Studio')
  const draft = notes.draft
  const id = await tabs.openCheckTab(dev, 'chat-session', true)
  if (typeof id !== 'string') throw new Error('Prüftab fehlt')
  request('area')
  await flushPromises()
  expect(notes.draft).toEqual(draft)
  expect(fakeApi().browser.discardCapture).not.toHaveBeenCalled()
  expect(notes.place.prototypeId).toBeUndefined()
  await tabs.closeTab(id)
  expect(tabs.activeId).toBe(first)
  expect(notes.place.prototypeId).toBe(proto)
  expect(notes.draft?.text).toBe('Entwurf im Studio')
})

it('behält beim Schreiben im Nachbartab und Neustart die gelesene Basis und den Ursprung', async () => {
  const tabs = useBrowserTabsStore()
  const notes = useStudioNotesStore()
  fakeApi().answer(browser.save, () => true)
  fakeApi().answer(browser.closeTab, () => undefined)
  const own = tabs.activeId!
  notes.edit(known)
  const origin = notes.draft?.tab
  await tabs.openTab({ ...dev, route: '/andere' })
  notes.setText('Korrektur')
  await tabs.closeTab(own)
  const saved = fakeApi().browser.save.mock.calls.at(-1)![0]
  fakeApi().answer(browser.restore, () => saved)
  setActivePinia(createPinia())
  await useBrowserTabsStore().restore()
  expect(useStudioNotesStore().draft).toMatchObject({
    tab: origin,
    text: 'Korrektur',
    note: { prototype: proto, route: '/kunden', id: known, baseRevision: 2, baseVersion: 'v1', editing: true }
  })
  expect(fakeApi().studioNotes.change).not.toHaveBeenCalled()
})

it('verwirft nach dem Schließen des letzten Tabs nur die Aufnahme des Entwurfs', async () => {
  const tabs = useBrowserTabsStore()
  const notes = useStudioNotesStore()
  fakeApi().answer(browser.save, () => true)
  fakeApi().answer(browser.closeTab, () => undefined)
  request('area')
  await flushPromises()
  notes.setText('Probe')
  await tabs.closeTab(tabs.activeId!)
  expect(fakeApi().browser.discardCapture).not.toHaveBeenCalled()
  await notes.cancel()
  expect(fakeApi().browser.discardCapture).toHaveBeenCalledExactlyOnceWith({ captureId: 'cp-01m9k00000000000aa' })
  expect(fakeApi().browser.save).toHaveBeenLastCalledWith({ tabs: [], active: 0, draft: null })
})

it.each(['geschlossen', 'andere Route', 'unbekannt'])(
  'bindet Bearbeiten aus allen Prototypen an die Notiz (%s)',
  async (state) => {
    const tabs = useBrowserTabsStore()
    const notes = useStudioNotesStore()
    const own = tabs.activeId!
    fakeApi().answer(browser.closeTab, () => undefined)
    fakeApi().answer(browser.navigate, () => ({ documentEpoch: 2 }))
    if (state === 'andere Route') await tabs.load('http://localhost:5173/anders')
    else await tabs.closeTab(own)
    if (state === 'geschlossen') {
      const studio = useStudioStore()
      studio.snapshot = {
        ...studio.snapshot,
        prototypes: [
          {
            kind: 'editable',
            file: 'f',
            version: 'v',
            id: proto,
            name: 'Liste',
            createdAt: '2026-12-12T09:00:00.000Z',
            source: { ...dev, route: '/' },
            openNotes: 1
          }
        ]
      }
    }
    await tabs.openTab({ ...dev, route: '/nachbar' }, { prototypeId: 'pr-01m9k00000000000aa' })
    notes.setFilter({ scope: 'all' })
    notes.edit(known)
    if (state === 'unbekannt') {
      expect(notes.draft).toBeNull()
      return
    }
    expect(notes.draft?.tab).toMatchObject({ source: dev, prototypeId: proto })
    await tabs.resumeDraft()
    expect(tabs.active).toMatchObject({ source: dev, prototypeId: proto })
  }
)

it('behält beim gescheiterten Verwerfen Entwurf und Aufnahme bis zur Bestätigung', async () => {
  const notes = useStudioNotesStore()
  const tabs = useBrowserTabsStore()
  request('area')
  await flushPromises()
  notes.setText('Behalten')
  const before = notes.draft
  fakeApi().answer(browser.save, () => false)
  await notes.cancel()
  expect(notes.draft).toEqual(before)
  expect(fakeApi().browser.discardCapture).not.toHaveBeenCalled()
  let finish!: (value: boolean) => void
  const pending = new Promise<boolean>((resolve) => {
    finish = resolve
  })
  fakeApi().answer(browser.save, () => pending)
  const retry = notes.cancel()
  await notes.cancel()
  await notes.save()
  expect(fakeApi().studioNotes.create).not.toHaveBeenCalled()
  expect(fakeApi().browser.discardCapture).not.toHaveBeenCalled()
  tabs.setViewport({ preset: 'mobile' })
  finish(true)
  await retry
  await flushPromises()
  expect(notes.draft).toBeNull()
  expect(fakeApi().browser.save.mock.calls.at(-1)?.[0].draft).toBeNull()
  expect(fakeApi().browser.discardCapture).toHaveBeenCalledExactlyOnceWith({ captureId: 'cp-01m9k00000000000aa' })
})

it('verwirft während des Anlegens keine Aufnahme', async () => {
  const notes = useStudioNotesStore()
  request('area')
  await flushPromises()
  notes.setText('Anlegen')
  fakeApi().answer(studioNotes.create, () => ({ ok: true, version: 'v', revision: 1 }))
  const pending = notes.save()
  await notes.cancel()
  await pending
  expect(fakeApi().studioNotes.create).toHaveBeenCalledTimes(1)
  expect(fakeApi().browser.discardCapture).not.toHaveBeenCalled()
  expect(notes.draft).toBeNull()
})
