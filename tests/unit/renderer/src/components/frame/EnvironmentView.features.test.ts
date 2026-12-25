import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { openView } from '@tests/unit/builders'
import type { Environment } from '@src/shared/environment'
import type { EditGuard } from '@src/renderer/src/explorer/edit-guard'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'

// Das Board lädt die Umgebung erst beim Öffnen nach (defineAsyncComponent); ein Stub nach Namen greift dort nicht.
vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

/** „Gehe zu → Features“ aus dem Menü: auch aus dem Vollbild, aber nicht, wenn eine Datei mit Änderungen erst fragt. */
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

async function view() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowBoardStore()
  vi.spyOn(workflow, 'follow').mockImplementation(() => {})
  const showFeatures = vi.spyOn(useWorkflowNavigationStore(), 'showFeatures')
  const mainView = useViewStore()
  const { wrapper, api } = mountWithApp(EnvironmentView, {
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
  await flushPromises()
  return { api, mainView, workflow, showFeatures, edits: useEditingStore() }
}

const dirtyGuard = (): EditGuard =>
  ({
    path: 'notiz.txt',
    name: 'notiz.txt',
    isDirty: () => true,
    canAutoSave: () => false,
    snapshot: () => undefined,
    save: () => Promise.resolve(true),
    autoSave: () => Promise.resolve(false)
  }) as unknown as EditGuard

describe('EnvironmentView: Menü „Gehe zu → Features“', () => {
  it('zeigt die Features im Raster', async () => {
    const { api, showFeatures } = await view()
    api.emit('app.commandRequested', 'go-features')
    await flushPromises()
    expect(showFeatures).toHaveBeenCalledOnce()
    expect(useViewStore().workflowView).toBe('features')
  })

  it('führt aus dem Vollbild zurück und zeigt die Features', async () => {
    const { api, mainView, showFeatures } = await view()
    void mainView.navigate({ type: 'restore', view: openView({ kind: 'file', path: 'notiz.txt' }) })
    expect(mainView.activeFile).toBe('notiz.txt')
    api.emit('app.commandRequested', 'go-features')
    await flushPromises()
    expect(mainView.activeFile).toBeUndefined()
    expect(showFeatures).toHaveBeenCalledOnce()
    expect(useViewStore().workflowView).toBe('features')
  })

  it('zeigt die Features ohne Rückfrage; die Datei mit Änderungen bleibt im Workspace-Tab dahinter (app-rahmen/43, 92)', async () => {
    const { api, mainView, edits, showFeatures } = await view()
    void mainView.navigate([
      { type: 'workspace' },
      { type: 'restore', view: openView({ kind: 'file', path: 'notiz.txt' }) }
    ])
    edits.register(mainView.activePane!, dirtyGuard())
    api.emit('app.commandRequested', 'go-features')
    await flushPromises()
    expect(edits.asking).toBeUndefined()
    expect(mainView.activeFile).toBeUndefined()
    expect(showFeatures).toHaveBeenCalled()
    expect(useViewStore().workflowView).toBe('features')
    expect(useViewPanesStore().arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'notiz.txt' }
    ])
    expect(edits.hasUnsaved()).toBe(true)
  })
})

describe('EnvironmentView: geöffnetes Epic (workflow-board/49)', () => {
  it('nimmt es nicht in eine andere Umgebung mit', async () => {
    await view()
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    expect(useWorkflowStateStore().epicId).toBe('welt')
    await (mounted as unknown as { setProps(props: object): Promise<void> }).setProps({
      environment: { name: 'andere', path: '/projekte/andere' }
    })
    expect(useWorkflowStateStore().epicId).toBeUndefined()
  })
})
