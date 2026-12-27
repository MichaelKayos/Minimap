import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { sid } from '@tests/fakes/session-id'

let api: FakeApi
let newSessions: ReturnType<typeof useNewSessionStore>
let mainView: ReturnType<typeof useViewStore>
let mainViewTabs: ReturnType<typeof useViewTabsStore>
let mainViewPanes: ReturnType<typeof useViewPanesStore>
beforeEach(() => {
  api = fakeApi()
  vi.clearAllMocks()
  setActivePinia(createPinia())
  newSessions = useNewSessionStore()
  mainView = useViewStore()
  mainViewTabs = useViewTabsStore()
  mainViewPanes = useViewPanesStore()
})

describe('Neue Session neben dem aktiven Feld: Wechsel während des Starts', () => {
  beforeEach(async () => {
    await useProviderSettingsStore().load()
    // Ein Workspace-Tab mit einer Datei vorn; im losen Tab käme die Session statt daneben (Entscheidung 22).
    void mainViewTabs.showWorkspace()
    void mainView.navigate({ type: 'open', content: { kind: 'file', path: 'a.md' }, edge: 'right' })
  })

  it('im losen Tab mit einer Datei allein ersetzt der Start sie, statt den Tab zu teilen (Entscheidung 22)', async () => {
    await useViewOpenStore().showAlone({ kind: 'file', path: 'b.md' })
    expect(mainViewTabs.frontTab?.kind).toBe('loose')
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await newSessions.startNewSession()
    expect(mainViewTabs.frontTab?.kind).toBe('loose')
    expect(mainView.panes.map(({ content }) => content)).toEqual([{ kind: 'session', id: 'neu', reading: false }])
    expect(mainViewPanes.arrangementPanes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'a.md' }])
  })

  it('zurück ins Raster während des Starts: Die Session kommt in ihr Feld der behaltenen Anordnung', async () => {
    let started!: (result: unknown) => void
    api.newSession.start.mockReturnValueOnce(new Promise((resolve) => (started = resolve)) as never)
    const starting = newSessions.startNewSession()
    expect(mainView.panes).toHaveLength(2)
    void mainView.navigate({ type: 'grid' })
    started({ ok: true, sessionId: 'neu' })
    await starting
    expect(mainViewPanes.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' },
      { kind: 'session', id: 'neu', reading: false }
    ])
  })

  it('zurück ins Raster, und der Start scheitert: Das leere Feld geht auch aus der behaltenen Anordnung', async () => {
    let started!: (result: unknown) => void
    api.newSession.start.mockReturnValueOnce(new Promise((resolve) => (started = resolve)) as never)
    const starting = newSessions.startNewSession()
    void mainView.navigate({ type: 'grid' })
    started({ ok: false, failure: { kind: 'cli-failed', message: 'geht nicht' } })
    await starting
    expect(mainViewPanes.arrangementPanes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'a.md' }])
  })

  it('schließt man das neue Feld während des Starts, läuft die Session ohne Feld weiter; nichts anderes schließt', async () => {
    let started!: (result: unknown) => void
    api.newSession.start.mockReturnValueOnce(new Promise((resolve) => (started = resolve)) as never)
    const starting = newSessions.startNewSession()
    void mainView.navigate({ type: 'close', pane: mainView.activePane! })
    started({ ok: true, sessionId: 'neu' })
    await starting
    expect(mainView.panes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'a.md' }])
    expect(useTerminalsStore().openIds).toEqual(['neu'])
  })
})
