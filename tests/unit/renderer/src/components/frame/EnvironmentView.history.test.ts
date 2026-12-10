import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import { defaultConfig } from '@src/shared/workflow/config'
import { feature, snapshot } from '@tests/unit/builders'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { useWorkflowStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'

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

/** Der Verlauf hält eine Ansicht erst nach einer Atempause fest. */
const settle = async (): Promise<void> => {
  await flushPromises()
  await new Promise((resolve) => setTimeout(resolve, 5))
  await flushPromises()
}

async function view() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStore()
  vi.spyOn(workflow, 'follow').mockImplementation(() => {})
  const terminals = useTerminalsStore()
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
  return { terminals, mainView, workflow, history: useViewHistoryStore() }
}

describe('EnvironmentView: Verlauf der Ansichten', () => {
  it('Raster → Datei → Features; Zurück, Zurück, Vor, Vor', async () => {
    const { terminals, mainView, workflow, history } = await view()
    expect(history.hasBack).toBe(false)

    await terminals.showFile('notiz.md')
    await settle()
    expect(history.hasBack).toBe(true)

    // Wie „Ticket aus dem Baum“: erst zurück, dann das Board. Das Raster dazwischen ist keine Ansicht.
    await terminals.back()
    workflow.showFeatures()
    await settle()

    await history.back()
    await settle()
    expect(mainView.activeFile).toBe('notiz.md')
    expect(workflow.view).toBeUndefined()
    expect(history.hasForward).toBe(true)

    await history.back()
    await settle()
    expect(mainView.activeFile).toBeUndefined()
    expect(workflow.view).toBeUndefined()
    expect(history.hasBack).toBe(false)

    await history.forward()
    await settle()
    expect(mainView.activeFile).toBe('notiz.md')
    await history.forward()
    await settle()
    expect(mainView.activeFile).toBeUndefined()
    expect(workflow.view).toBe('features')
    expect(history.hasForward).toBe(false)
  })

  it('Zurück landet nicht auf einem Epic, das es inzwischen nicht mehr gibt (workflow-board/50)', async () => {
    const { terminals, workflow, history } = await view()
    const titles = { inbox: 'E', clarify: 'K', ready: 'B', build: 'B', verify: 'N', closed: 'G' }
    useWorkflowStateStore().config = {
      ...defaultConfig(titles, 'a', 'b', 'c'),
      epics: [{ id: 'welt', title: 'Welt', description: '' }]
    }
    useWorkflowStateStore().snapshot = snapshot({
      features: [feature({ id: 'dorf', path: '.scratch/dorf', epic: 'welt' })]
    })
    useWorkflowNavigationStore().showEpic('welt')
    await settle()
    await terminals.showFile('notiz.md')
    await settle()
    // Das Epic wird gelöscht: kein Eintrag mehr, kein Feature nennt es.
    useWorkflowStateStore().config = { ...useWorkflowStateStore().config!, epics: [] }
    useWorkflowStateStore().snapshot = snapshot({ features: [feature({ id: 'dorf', path: '.scratch/dorf' })] })
    await settle()
    await history.back()
    await settle()
    // Der Eintrag „Epic Welt“ ist tot und wird übersprungen: Es geht ins Raster, nicht in eine leere Übersicht.
    expect(useWorkflowStateStore().epicId).toBeUndefined()
    expect(workflow.view).toBeUndefined()
  })

  it('ein neuer Wechsel nach Zurück verwirft das Vor', async () => {
    const { terminals, history } = await view()
    await terminals.showFile('a.md')
    await settle()
    await history.back()
    await settle()
    expect(history.hasForward).toBe(true)
    await terminals.showFile('b.md')
    await settle()
    expect(history.hasForward).toBe(false)
    expect(history.hasBack).toBe(true)
  })

  it('Alt+← geht zurück, außer das Terminal hat den Fokus; die Maustaste 3 immer', async () => {
    const { terminals, history } = await view()
    await terminals.showFile('a.md')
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
