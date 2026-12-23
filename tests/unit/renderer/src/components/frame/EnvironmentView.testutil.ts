import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { defineComponent, h, type Component, type PropType } from 'vue'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import type { Session } from '@src/shared/session'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'

// Gemeinsamer Aufbau der Tests von EnvironmentView (EnvironmentView*.test.ts).

/**
 * Die Kachel hat eigene Tests (`SessionTile.test.ts`). Hier steht sie nur mit
 * Titel und dem Knopf, der im Raster den Fokus trägt.
 */
const TileStub = defineComponent({
  props: { session: { type: Object as PropType<Session>, required: true }, provisional: Boolean },
  emits: ['open'],
  setup(props, { emit }) {
    return () =>
      h('article', [
        h('h2', [h('button', { class: 'open-session', onClick: () => emit('open') }, props.session.title)])
      ])
  }
})

/** Die Seitenleiste hat eigene Tests; die Umgebung ruft nur ihre Methoden. */
const SidePanelStub = defineComponent({
  setup(_props, { expose }) {
    expose({ show: () => Promise.resolve(), focusCurrent: () => Promise.resolve(), reveal: () => {} })
    return () => h('div', { class: 'side-panel-stub' })
  }
})

/** Alles, was eigene Tests hat oder happy-dom nicht kann (xterm), bleibt außen vor. */
export const stubs = {
  SessionTile: TileStub,
  TerminalPane: true,
  ShellTerminal: true,
  StartTerminal: true,
  FileExplorer: true,
  ProjectSetup: true,
  WorkflowView: true,
  TemplatePicker: true,
  TemplateSplitButton: true,
  SessionPicker: true,
  NewSessionDialog: true,
  SplitDivider: true,
  FilePreview: true,
  FileSearch: true,
  ReadingView: true,
  ArchiveList: defineComponent({ setup: () => () => h('section', { class: 'archive' }, [h('h1', 'Archiv')]) }),
  EndedList: true,
  StartSteps: true,
  RenameDialog: true,
  StopQuestionDialog: true,
  AskDialog: true,
  SessionHeader: true,
  EdgeDropZones: true,
  SidePanel: SidePanelStub
}

/** Die Seite Inbox als Muster: Ohne die Kern-Erweiterung trifft es nichts (Probe „Entfernen“, erweiterungen/22). */
const inboxView = import.meta.glob('/src/renderer/src/components/agent-inbox/InboxView.vue')

/**
 * Lädt die Seite Inbox vorab, die MainPages erst beim Öffnen nachlädt (defineAsyncComponent).
 * Als `beforeAll` gehört das erste, kalte Laden nicht in die Frist der Fälle, die nur ihr Öffnen prüfen.
 */
export const loadInbox = (): Promise<unknown> => Promise.all(Object.values(inboxView).map((load) => load()))

export const environment: Environment = { name: 'demo', path: '/projekte/demo' } as Environment

export const review = session({ id: 'a', title: 'Review', status: 'needs-you', location: 'background' })
export const finished = session({ id: 'b', title: 'Fertig', status: 'free', location: 'background' })
export const live = session({ id: 'c', title: 'Live', status: 'free', location: 'background' })

/**
 * `view` für eine Testdatei: `remember` bekommt die Ansicht, damit die Datei sie nach dem Fall abbaut. `extra` ersetzt
 * einzelne Stubs, etwa die Seitenleiste durch die echte Gliederung der Einstellungen.
 */
export function viewFor(
  remember: (wrapper: { unmount(): void }) => void,
  extra: Partial<Record<keyof typeof stubs, Component | boolean>> = {}
) {
  async function view(sessions: Session[] = [review, finished, live]) {
    const pinia = createPinia()
    setActivePinia(pinia)
    // Das Board liest seine Daten selbst; hier geht es nur ums Raster.
    vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
    const terminals = useTerminalsStore()
    const { wrapper, api } = mountWithApp(EnvironmentView, {
      props: { environment },
      api: {
        sessions: { list: () => Promise.resolve({ revision: 1, sessions }) },
        newSession: { choices: () => Promise.resolve({ folder: '' }) }
      },
      pinia,
      stubs: { ...stubs, ...extra },
      attach: true
    })
    remember(wrapper)
    await flushPromises()
    return { wrapper, api, terminals }
  }

  return view
}
