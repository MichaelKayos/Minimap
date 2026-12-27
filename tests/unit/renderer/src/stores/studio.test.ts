import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyStudio, type StudioSnapshot } from '@src/shared/studio/model'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import type { Session } from '@src/shared/session'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  api.studio.create.mockResolvedValue({ ok: true })
  api.studio.assign.mockResolvedValue({ ok: true })
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  setActivePinia(createPinia())
})

const clickdummy = { path: '.scratch/kunden/prototype/liste/clickdummy.html', area: 'kunden', topic: 'liste' }
const snapshot = (fields: Partial<StudioSnapshot>): StudioSnapshot => ({ ...emptyStudio(), revision: 1, ...fields })

describe('Speicher des Reiters „Studio“ (design-studio/08)', () => {
  it('folgt dem Hauptprozess und übernimmt nur einen neueren Stand', () => {
    const studio = useStudioStore()
    studio.follow()
    studio.follow()
    expect(api.studio.show).toHaveBeenCalledTimes(1)
    api.emit('studio.snapshot', snapshot({ revision: 2, unset: [clickdummy] }))
    api.emit('studio.snapshot', snapshot({ revision: 1 }))
    expect(studio.snapshot.unset).toEqual([clickdummy])
  })

  it('legt einen Clickdummy beim ersten Öffnen an, ein zweiter Klick mit derselben ID (S7)', async () => {
    const studio = useStudioStore()
    api.studio.create.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ reason: 'exists' })
    await studio.openUnset(clickdummy)
    await studio.openUnset(clickdummy)
    const [first, second] = api.studio.create.mock.calls.map(([input]) => input)
    expect(first).toEqual({
      id: expect.stringMatching(/^pr-[0-9a-z]{18}$/),
      name: 'liste',
      source: { kind: 'file', path: clickdummy.path }
    })
    expect(second?.id).toBe(first?.id)
    // `exists` ist kein Fehler: Die Datei gibt es, sie wird gewählt.
    expect(studio.selected).toBe(first?.id)
  })

  it('speichert eine Dev-URL nur als Loopback ohne Query; sonst bleibt der Grund', async () => {
    const studio = useStudioStore()
    studio.showDevUrl()
    expect(await studio.saveDevUrl('App', 'http://kunden.example.com/')).toBe('not-loopback')
    expect(await studio.saveDevUrl('App', 'https://localhost:5173/')).toBe('invalid')
    expect(await studio.saveDevUrl('App', 'http://localhost:5173/a?b=1')).toBe('query')
    expect(api.studio.create).not.toHaveBeenCalled()
    expect(await studio.saveDevUrl(' App ', 'http://localhost:5173/kunden')).toBeUndefined()
    expect(api.studio.create).toHaveBeenCalledWith({
      id: expect.any(String),
      name: 'App',
      source: { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' }
    })
    expect(studio.dialog).toBeUndefined()
  })

  it('öffnet eine HTML-Datei aus dem Explorer im Studio: der vorhandene Prototyp, sonst ein neuer', async () => {
    const studio = useStudioStore()
    studio.follow()
    api.emit('explorer.studioChosen', 'web/start.html')
    await flushPromises()
    expect(api.studio.create).toHaveBeenCalledWith({
      id: expect.any(String),
      name: 'start',
      source: { kind: 'file', path: 'web/start.html' }
    })
    api.emit(
      'studio.snapshot',
      snapshot({
        revision: 2,
        prototypes: [
          {
            kind: 'editable',
            file: 'f',
            version: 'v',
            id: 'pr-01m9k00000000000aa',
            name: 'Liste',
            createdAt: '2026-12-12T09:00:00.000Z',
            source: { kind: 'file', path: clickdummy.path },
            openNotes: 0
          }
        ]
      })
    )
    api.emit('explorer.studioChosen', clickdummy.path)
    await flushPromises()
    expect(api.studio.create).toHaveBeenCalledTimes(1)
    expect(studio.selected).toBe('pr-01m9k00000000000aa')
  })

  it('meldet einen abgewiesenen Schreibvorgang als Wort', async () => {
    const studio = useStudioStore()
    api.studio.assign.mockResolvedValueOnce({ reason: 'gone' })
    expect(await studio.assign('pr-01m9k00000000000aa', null)).toBe(false)
    expect(useNoticesStore().items.at(-1)).toMatchObject({
      tone: 'error',
      text: 'Studio',
      detail: 'Inzwischen gelöscht'
    })
  })
})

describe('Prototyp im Studio öffnen (design-studio/16)', () => {
  const entry = (id: string, source: { kind: 'file'; path: string } | null) => ({
    kind: 'editable' as const,
    file: `f-${id}`,
    version: 'v',
    id,
    name: id,
    createdAt: '2026-12-12T09:00:00.000Z',
    source,
    openNotes: 0
  })

  it('öffnet den Prototyp als Tab der Browser-Ansicht und aktiviert ihn beim zweiten Mal', async () => {
    const studio = useStudioStore()
    studio.snapshot = snapshot({ prototypes: [entry('pr-a', { kind: 'file', path: 'web/a.html' })] })
    studio.open('pr-a')
    await flushPromises()
    const tabs = useBrowserTabsStore()
    expect(useViewStore().page).toBe('studio')
    expect(tabs.tabs).toHaveLength(1)
    expect(tabs.active).toMatchObject({ prototypeId: 'pr-a', source: { kind: 'file', path: 'web/a.html' } })
    expect(api.browser.openTab).toHaveBeenCalledWith({
      tabId: tabs.activeId,
      source: { kind: 'file', path: 'web/a.html' },
      prototypeId: 'pr-a'
    })
    studio.open('pr-a')
    await flushPromises()
    expect(tabs.tabs).toHaveLength(1)
    expect(studio.selected).toBe('pr-a')
  })

  it('öffnet einen neu angelegten Clickdummy gleich, noch bevor der Stand ihn kennt', async () => {
    const studio = useStudioStore()
    await studio.openUnset(clickdummy)
    await flushPromises()
    expect(useBrowserTabsStore().active?.source).toEqual({ kind: 'file', path: clickdummy.path })
  })

  it('wählt einen Prototyp ohne Quelle nur aus', async () => {
    const studio = useStudioStore()
    studio.snapshot = snapshot({ prototypes: [entry('pr-b', null)] })
    studio.open('pr-b')
    await flushPromises()
    expect(studio.selected).toBe('pr-b')
    expect(api.browser.openTab).not.toHaveBeenCalled()
    expect(useViewStore().page).toBeUndefined()
  })

  it('öffnet den gewählten Prototyp, sobald er seine Quelle bekommt (Q8: die Quelle folgt der Session)', async () => {
    const studio = useStudioStore()
    const id = 'pr-01m9k00000000000aa'
    studio.follow()
    api.emit('studio.snapshot', snapshot({ revision: 2, prototypes: [entry(id, null)] }))
    studio.open(id)
    api.emit('studio.snapshot', snapshot({ revision: 3, prototypes: [entry(id, null)] }))
    await flushPromises()
    expect(api.browser.openTab).not.toHaveBeenCalled()
    const source = { kind: 'file', path: '.scratch/kunden/prototype/neu/clickdummy.html' } as const
    api.emit('studio.snapshot', snapshot({ revision: 4, prototypes: [entry(id, source)] }))
    await flushPromises()
    expect(api.browser.openTab).toHaveBeenCalledWith(expect.objectContaining({ source, prototypeId: id }))
  })

  it('öffnet nach einem neuen Folgen nicht von selbst: Der leere Stand kannte den Prototyp nicht', async () => {
    const studio = useStudioStore()
    const id = 'pr-01m9k00000000000aa'
    studio.follow()
    studio.selected = id
    const source = { kind: 'file', path: 'web/a.html' } as const
    api.emit('studio.snapshot', snapshot({ revision: 2, prototypes: [entry(id, source)] }))
    await flushPromises()
    expect(api.browser.openTab).not.toHaveBeenCalled()
  })

  it('lädt die Tabs eines Prototyps neu, sobald seine Datei in einem anderen Ordner gilt (S12)', async () => {
    const studio = useStudioStore()
    const sessions = useSessionsStore()
    const session = (worktree?: string) =>
      ({ id: sid('s-1'), cwd: 'C:/p', lastActivity: 0, archived: false, ...(worktree && { worktree }) }) as Session
    const withSession = (id: string, source: { kind: 'file'; path: string } | null) => ({
      ...entry(id, source),
      session: sid('s-1')
    })
    studio.snapshot = snapshot({ prototypes: [entry('pr-a', { kind: 'file', path: 'web/a.html' })] })
    studio.open('pr-a')
    await flushPromises()
    api.browser.navigate.mockResolvedValue({ documentEpoch: 2 })
    const tabId = useBrowserTabsStore().activeId
    // Zugeordnet, die eben gestartete Session steht noch nicht in der Liste: Es gilt weiter der Ordner des Fensters.
    studio.snapshot = snapshot({ revision: 2, prototypes: [withSession('pr-a', { kind: 'file', path: 'web/a.html' })] })
    sessions.sessions = [session()]
    await flushPromises()
    expect(api.browser.navigate).not.toHaveBeenCalled()
    sessions.sessions = [session('C:/p-wt')]
    await flushPromises()
    expect(api.browser.navigate).toHaveBeenCalledWith({ tabId, action: { kind: 'reload' } })
    // Das Studio liest neu: Ein Prototyp ohne Quelle sucht seinen Clickdummy jetzt dort (Q8).
    expect(api.studio.show).toHaveBeenCalled()
  })
})

describe('Prototyp entfernen (design-studio/08)', () => {
  const entry = {
    kind: 'editable' as const,
    file: 'f-pr-a',
    version: 'v3',
    id: 'pr-a',
    name: 'Kunden',
    createdAt: '2026-12-12T09:00:00.000Z',
    source: null,
    openNotes: 0
  }

  it('fragt nach, entfernt mit Version und hebt die Auswahl auf', async () => {
    const studio = useStudioStore()
    studio.snapshot = snapshot({ prototypes: [entry] })
    studio.selected = 'pr-a'
    const asked: unknown[] = []
    useDialogsStore().confirm = async (question) => {
      asked.push(question)
      return true
    }
    api.studio.remove.mockResolvedValueOnce({ ok: true })
    await studio.remove('pr-a')
    expect(asked).toEqual([expect.objectContaining({ destructive: true })])
    expect(api.studio.remove).toHaveBeenCalledWith({ id: 'pr-a', version: 'v3' })
    expect(studio.selected).toBeUndefined()
  })

  it('lässt die Auswahl eines anderen Prototyps stehen', async () => {
    const studio = useStudioStore()
    studio.snapshot = snapshot({ prototypes: [entry] })
    studio.selected = 'pr-b'
    useDialogsStore().confirm = async () => true
    api.studio.remove.mockResolvedValueOnce({ ok: true })
    await studio.remove('pr-a')
    expect(studio.selected).toBe('pr-b')
  })

  it('entfernt nichts ohne Zustimmung und nichts Unbekanntes', async () => {
    const studio = useStudioStore()
    studio.snapshot = snapshot({ prototypes: [entry] })
    studio.selected = 'pr-a'
    useDialogsStore().confirm = async () => false
    await studio.remove('pr-a')
    await studio.remove('pr-unbekannt')
    expect(api.studio.remove).not.toHaveBeenCalled()
    expect(studio.selected).toBe('pr-a')
  })

  it('behält die Auswahl, wenn der Hauptprozess ablehnt', async () => {
    const studio = useStudioStore()
    studio.snapshot = snapshot({ prototypes: [entry] })
    studio.selected = 'pr-a'
    useDialogsStore().confirm = async () => true
    api.studio.remove.mockResolvedValueOnce({ reason: 'changed' })
    await studio.remove('pr-a')
    expect(studio.selected).toBe('pr-a')
  })
})
