import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { Environment } from '../../../../../../src/shared/environment'
import type { EditGuard } from '../../../../../../src/renderer/src/explorer/edit-guard'
import { useEditingStore } from '../../../../../../src/renderer/src/stores/editing'
import { useViewStore } from '../../../../../../src/renderer/src/stores/view'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import EnvironmentView from '../../../../../../src/renderer/src/components/frame/EnvironmentView.vue'

// Das Board lädt die Umgebung erst beim Öffnen nach (defineAsyncComponent); ein Stub nach Namen greift dort nicht.
vi.mock('../../../../../../src/renderer/src/components/workflow/WorkflowView.vue', () => ({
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
  const workflow = useWorkflowStore()
  vi.spyOn(workflow, 'follow').mockImplementation(() => {})
  const showFeatures = vi.spyOn(workflow, 'showFeatures')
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
    const { api, showFeatures, workflow } = await view()
    api.emit('go.requested', 'features')
    await flushPromises()
    expect(showFeatures).toHaveBeenCalledOnce()
    expect(workflow.view).toBe('features')
  })

  it('führt aus dem Vollbild zurück und zeigt die Features', async () => {
    const { api, mainView, showFeatures, workflow } = await view()
    mainView.set({ kind: 'open', primary: { kind: 'file', path: 'notiz.txt' } })
    expect(mainView.previewPath).toBe('notiz.txt')
    api.emit('go.requested', 'features')
    await flushPromises()
    expect(mainView.previewPath).toBeUndefined()
    expect(showFeatures).toHaveBeenCalledOnce()
    expect(workflow.view).toBe('features')
  })

  it('bleibt im Vollbild und zeigt die Features nicht, solange eine Datei mit Änderungen fragt', async () => {
    const { api, mainView, edits, showFeatures, workflow } = await view()
    mainView.set({ kind: 'open', primary: { kind: 'file', path: 'notiz.txt' } })
    edits.register('primary', dirtyGuard())
    api.emit('go.requested', 'features')
    await flushPromises()
    // Das Zurück wartet auf die Antwort der Rückfrage: Die Vorschau bleibt.
    expect(edits.asking).toBeDefined()
    expect(mainView.previewPath).toBe('notiz.txt')
    expect(showFeatures).not.toHaveBeenCalled()
    expect(workflow.view).not.toBe('features')
    // Mit „Abbrechen“ bleibt alles, wie es war.
    edits.asking!.resolve('cancel')
    await flushPromises()
    expect(mainView.previewPath).toBe('notiz.txt')
    expect(showFeatures).not.toHaveBeenCalled()
  })
})

describe('EnvironmentView: geöffnetes Epic (workflow-board/49)', () => {
  it('nimmt es nicht in eine andere Umgebung mit', async () => {
    const { workflow } = await view()
    workflow.showEpic('welt')
    await flushPromises()
    expect(workflow.epicId).toBe('welt')
    await (mounted as unknown as { setProps(props: object): Promise<void> }).setProps({
      environment: { name: 'andere', path: '/projekte/andere' }
    })
    expect(workflow.epicId).toBeUndefined()
  })
})
