import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import { defaultConfig } from '@src/shared/workflow/config'
import { feature, snapshot, ticket } from '@tests/unit/builders'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'
import { contract } from '@src/shared/contract'
import { scopeData } from '@tests/fakes/cost-scopes'
import { createFakeApi } from '@tests/unit/fake-api'

// Das Board lädt die Umgebung erst beim Öffnen nach (defineAsyncComponent); ein Stub nach Namen greift dort nicht.
vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

/** Zurück und Vor (app-rahmen/30) über die echte Umgebung: Raster, Datei, Features. */
const stubs = {
  SessionTile: true,
  TerminalPane: true,
  StartTerminal: true,
  FileExplorer: true,
  ProjectSetup: true,
  WorkflowView: true,
  TemplatePicker: true,
  TemplateSplitButton: true,
  SessionSwitcher: true,
  SessionPicker: true,
  NewSessionDialog: true,
  SplitDivider: true,
  FilePreview: true,
  FileSearch: true,
  ReadingView: true,
  ArchiveList: true,
  EndedList: true,
  StartSteps: true,
  RenameDialog: true,
  StopQuestionDialog: true,
  AskDialog: true,
  SessionHeader: true,
  EdgeDropZones: true,
  SidePanel: true
}
const environment: Environment = { name: 'demo', path: '/projekte/demo' } as Environment

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Der Verlauf hält jeden Wechsel fest, sobald er steht (`navigate`); ohne Zeitgeber genügen die Versprechen. */
const settle = async (): Promise<void> => {
  await flushPromises()
}

async function view() {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
  const mainView = useViewStore()
  const { wrapper } = mountWithApp(EnvironmentView, {
    props: { environment },
    api: {
      sessions: { list: () => Promise.resolve({ revision: 1, sessions: [] }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    pinia,
    stubs,
    attach: true
  })
  mounted = wrapper
  await settle()
  return { mainView, history: useViewHistoryStore() }
}

describe('EnvironmentView: Verlauf der Ansichten', () => {
  it('Raster → Datei → Features; Zurück, Zurück, Vor, Vor', async () => {
    const { mainView, history } = await view()
    expect(history.hasBack).toBe(false)

    await useViewOpenStore().showFile('notiz.md')
    await settle()
    expect(history.hasBack).toBe(true)

    // Wie „Gehe zu → Features“ aus dem Vollbild: zurück zum Raster und die Features in einem Wechsel. Das Raster dazwischen ist keine Ansicht.
    useWorkflowNavigationStore().showFeatures()
    await settle()

    await history.back()
    await settle()
    expect(mainView.activeFile).toBe('notiz.md')
    expect(useViewStore().workflowView).toBeUndefined()
    expect(history.hasForward).toBe(true)

    await history.back()
    await settle()
    expect(mainView.activeFile).toBeUndefined()
    expect(useViewStore().workflowView).toBeUndefined()
    expect(history.hasBack).toBe(false)

    await history.forward()
    await settle()
    expect(mainView.activeFile).toBe('notiz.md')
    await history.forward()
    await settle()
    expect(mainView.activeFile).toBeUndefined()
    expect(useViewStore().workflowView).toBe('features')
    expect(history.hasForward).toBe(false)
  })

  it('Zurück landet nicht auf einem Epic, das es inzwischen nicht mehr gibt (workflow-board/50)', async () => {
    const { history } = await view()
    const titles = { inbox: 'E', clarify: 'K', ready: 'B', build: 'B', verify: 'N', closed: 'G' }
    useWorkflowStateStore().config = {
      ...defaultConfig(titles, 'a', 'b', 'c'),
      epics: [{ id: 'welt', title: 'Welt', description: '', features: [] }]
    }
    useWorkflowStateStore().snapshot = snapshot({
      features: [feature({ id: 'dorf', path: '.scratch/dorf', epic: 'welt' })]
    })
    useWorkflowNavigationStore().showEpic('welt')
    await settle()
    await useViewOpenStore().showFile('notiz.md')
    await settle()
    // Das Epic wird gelöscht: kein Eintrag mehr, kein Feature nennt es.
    useWorkflowStateStore().config = { ...useWorkflowStateStore().config!, epics: [] }
    useWorkflowStateStore().snapshot = snapshot({ features: [feature({ id: 'dorf', path: '.scratch/dorf' })] })
    await settle()
    await history.back()
    await settle()
    // Der Eintrag „Epic Welt“ ist tot und wird übersprungen: Es geht ins Raster, nicht in eine leere Übersicht.
    expect(useWorkflowStateStore().epicId).toBeUndefined()
    expect(useViewStore().workflowView).toBeUndefined()
  })

  it('ein neuer Wechsel nach Zurück verwirft das Vor', async () => {
    const { history } = await view()
    await useViewOpenStore().showFile('a.md')
    await settle()
    await history.back()
    await settle()
    expect(history.hasForward).toBe(true)
    await useViewOpenStore().showFile('b.md')
    await settle()
    expect(history.hasForward).toBe(false)
    expect(history.hasBack).toBe(true)
  })

  it('zwei Tabs: Alt+← geht nur im vorderen zurück, der Wechsel des Tabs ist kein Schritt (app-rahmen/96)', async () => {
    const { mainView, history } = await view()
    await useViewOpenStore().showFile('a.md')
    await settle()
    const loose = useViewTabsStore().tabs.front
    await useViewTabsStore().newWorkspaceTab()
    await settle()
    expect(history.hasBack).toBe(false)
    const alt = (): void => {
      const key = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, cancelable: true })
      key.getModifierState = () => false
      window.dispatchEvent(key)
    }
    alt()
    await settle()
    expect(useViewTabsStore().tabs.list).toHaveLength(2)
    expect(useViewTabsStore().tabs.front).not.toBe(loose)
    await useViewTabsStore().showTab(loose)
    await settle()
    expect(mainView.activeFile).toBe('a.md')
    alt()
    await settle()
    expect(useViewTabsStore().tabs.front).toBe(loose)
    expect(mainView.activeFile).toBeUndefined()
    expect(history.hasForward).toBe(true)
  })

  it('Alt+← geht zurück, außer das Terminal hat den Fokus; die Maustaste 3 immer', async () => {
    const { history } = await view()
    await useViewOpenStore().showFile('a.md')
    await settle()
    const back = vi.spyOn(history, 'back')

    const field = document.createElement('div')
    field.className = 'xterm'
    document.body.append(field)
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }))
    expect(back).not.toHaveBeenCalled()
    field.remove()

    // happy-dom meldet `AltGraph` schon bei Alt allein; ein echter Chromium nicht.
    const alt = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, cancelable: true })
    alt.getModifierState = () => false
    window.dispatchEvent(alt)
    expect(back).toHaveBeenCalledOnce()
    expect(alt.defaultPrevented).toBe(true)
    window.dispatchEvent(new MouseEvent('mouseup', { button: 3 }))
    expect(back).toHaveBeenCalledTimes(2)
    const forward = vi.spyOn(history, 'forward')
    window.dispatchEvent(new MouseEvent('mouseup', { button: 4 }))
    expect(forward).toHaveBeenCalledOnce()
  })
})

async function costsView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
  const api = createFakeApi({
    sessions: { list: () => Promise.resolve({ revision: 1, sessions: [] }) },
    newSession: { choices: () => Promise.resolve({ folder: '' }) }
  })
  api.answer(contract.costs.watch, () => undefined)
  api.answer(contract.costs.snapshot, () => scopeData())
  const { wrapper } = mountWithApp(EnvironmentView, { props: { environment }, api, pinia, stubs, attach: true })
  mounted = wrapper
  // Das Board kennt Feature und Ticket der Kostenseiten; Zurück und Vor prüfen sie dort.
  useWorkflowStateStore().snapshot = snapshot({
    features: [feature({ id: 'kosten', path: '.scratch/kosten', epic: 'analytics' })],
    tickets: [ticket({ path: 'kosten/07.md', feature: 'kosten' })]
  })
  await settle()
  return { api, wrapper, mainView: useViewStore(), history: useViewHistoryStore() }
}

/** Die Kostenseite lädt erst beim Öffnen (`defineAsyncComponent`); ihr Code braucht mehr als einen Takt. */
async function shown(check: () => boolean): Promise<void> {
  await vi.waitFor(async () => {
    await settle()
    if (!check()) throw new Error('noch nicht da')
  })
}

function altLeft(): void {
  // happy-dom meldet `AltGraph` schon bei Alt allein; ein echter Chromium nicht.
  const alt = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, cancelable: true })
  alt.getModifierState = () => false
  window.dispatchEvent(alt)
}

const heading = () => document.querySelector('.costs-page h1')

describe('EnvironmentView: Kostenseiten im Verlauf (kosten/07)', () => {
  // Den Code der Kostenseite einmal vorab umwandeln: Unter Last in der CI brauchte das erste Laden mehr als die
  // Sekunde von `vi.waitFor`. Die Seite lädt trotzdem erst beim Öffnen, über `defineAsyncComponent`.
  beforeAll(() => import('@src/renderer/src/components/costs/CostsPage.vue'), 30_000)

  it('Kosten → Feature → Ticket; Alt+← und der Zurück-Link führen dorthin, woher man kam', async () => {
    const { mainView, history } = await costsView()
    await mainView.navigate({ type: 'costs' })
    await shown(() => heading()?.textContent?.trim() === 'Kosten')
    // Der Code der Seite lädt erst jetzt; ist die Überschrift da, setzt `MainPages` den Fokus.
    expect(document.activeElement).toBe(heading())
    await mainView.navigate({ type: 'costs', scope: { kind: 'feature', id: 'kosten' } })
    await shown(() => heading()?.textContent?.trim() === 'Kosten und Analytics')
    await mainView.navigate({ type: 'costs', scope: { kind: 'ticket', id: 'kosten/07.md' } })
    await shown(() => heading()?.textContent?.trim() === '#07 Seiten')
    expect(document.querySelector('.costs-page .back-link')?.textContent?.trim()).toBe('Kosten und Analytics')

    altLeft()
    await shown(() => heading()?.textContent?.trim() === 'Kosten und Analytics')
    expect(mainView.view).toEqual({ kind: 'costs', scope: { kind: 'feature', id: 'kosten' } })
    expect(document.activeElement).toBe(heading())
    expect(document.querySelector('.costs-page .back-link')?.textContent?.trim()).toBe('Kosten')

    document.querySelector<HTMLButtonElement>('.costs-page .back-link')?.click()
    await shown(() => heading()?.textContent?.trim() === 'Kosten')
    expect(mainView.view).toEqual({ kind: 'costs' })
    expect(history.hasForward).toBe(true)
  })

  it('Zurück überspringt die Seite einer Session, die es im Stoff nicht mehr gibt', async () => {
    const { api, mainView } = await costsView()
    await mainView.navigate({ type: 'costs' })
    await mainView.navigate({ type: 'costs', scope: { kind: 'session', id: 'a' } })
    await mainView.navigate({ type: 'costs', scope: { kind: 'session', id: 'e' } })
    await shown(() => heading()?.textContent?.trim() === 'Nebenarbeit')
    const without = scopeData()
    without.revision = 9
    without.sessions = without.sessions.filter(({ sessionId }) => sessionId !== 'a')
    api.emit('costs.changed', without)
    await settle()
    altLeft()
    await shown(() => heading()?.textContent?.trim() === 'Kosten')
    expect(mainView.view).toEqual({ kind: 'costs' })
  })
})
