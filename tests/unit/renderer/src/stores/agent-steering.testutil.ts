/** Ein Fenster, dem ein Agent etwas zeigen will (agenten-zugriff/10): der Aufbau für die Tests des Steuerns. */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { snapshot, feature, ticket } from '@tests/unit/builders'
import { agentAccess } from '@src/shared/contract/agent-access'
import type { SteerAction, SteerAnswer } from '@src/shared/agent-api/steering'
import type { WindowRequest } from '@src/shared/agent-api/access-overview'
import OperationStack from '@src/renderer/src/components/frame/OperationStack.vue'
import { useFollowers } from '@src/renderer/src/composables/use-followers'
import { useViewHistory } from '@src/renderer/src/composables/use-view-history'
import { useAgentAccessStore } from '@src/renderer/src/stores/agent-access'
import { useAgentSteeringStore } from '@src/renderer/src/stores/agent-steering'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { codex, grantOf } from '../components/agent-access/access-builders'

export const PATH = '.scratch/alpha/issues/01-a.md'
/** Ein Klick auf „Einmal erlauben“ im Hauptbereich. */
export const clicked = vi.fn()
/** Die Uhr des Fensters steht, bis ein Fall sie weiterstellt. */
let now = 0
export const wait = (ms: number): void => void (now += ms)
let mounted: { unmount(): void } | undefined

const Host = defineComponent({
  setup() {
    useViewHistory()
    // Wie in der App (`useEnvironmentFollowers`): Das Folgen beginnt erst nach dem Einhängen.
    useFollowers([useAgentSteeringStore(), useAgentAccessStore()])
    return () => [
      h('textarea', { id: 'feld' }),
      h('button', { id: 'knopf' }),
      h('div', { id: 'rahmen', tabindex: 0 }),
      h('main', [h('button', { id: 'erlauben', onClick: clicked })]),
      h(OperationStack)
    ]
  }
})

/** Je Fall eine stehende Uhr und ein eigenes Fenster, das danach nichts mehr hört. */
export function useSteeredWindow(): void {
  beforeEach(() => {
    now = 1_000_000
    clicked.mockClear()
    vi.spyOn(performance, 'now').mockImplementation(() => now)
  })
  afterEach(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    mounted?.unmount()
    vi.restoreAllMocks()
  })
}

/** Der Zeiger auf `target`: eine ganze Geste oder ein Teil davon. */
export function point(target: Element, ...types: string[]): void {
  const events = types.length ? types : ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']
  for (const type of events) target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1 }))
}

export async function start({ requests = [] as WindowRequest[] } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const api = createFakeApi({ app: { missingFiles: async () => [] } })
  let access = { grants: [grantOf({ level: 'control' })], requests }
  api.answer(agentAccess.list, () => access)
  const grant = vi.fn(() => ({ ok: true as const }))
  api.answer(agentAccess.grant, grant)
  const workflow = useWorkflowStateStore()
  const { wrapper } = mountWithApp(Host, { api, pinia, attach: true })
  mounted = wrapper
  // Ein echter Rahmen lüde in happy-dom eine Seite.
  Object.defineProperty(wrapper.get('#rahmen').element, 'tagName', { value: 'IFRAME' })
  workflow.snapshot = snapshot({
    features: [feature({ id: 'alpha', title: 'Alpha' }), feature({ id: 'beta', title: 'Beta', path: '.scratch/beta' })],
    tickets: [ticket({ feature: 'alpha', number: '01', title: 'Erstes', path: PATH })]
  })
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  await flushPromises()
  let requestId = 0
  /** Vorher ruht der Nutzer `rest` lang. */
  async function steer(
    action: SteerAction,
    { focused = true, rest = 10_000, left = 9_000 } = {}
  ): Promise<SteerAnswer | undefined> {
    wait(rest)
    requestId += 1
    const id = requestId
    api.emit('view.steer', {
      requestId: id,
      action,
      caller: { holder: codex, name: 'Codex' },
      focused,
      until: Date.now() + left
    })
    await flushPromises()
    return api.view.steered.mock.calls.find(([sent]) => sent.requestId === id)?.[0].answer
  }
  async function setAccess(next: typeof access) {
    access = next
    api.emit('agentAccess.changed', next)
    await flushPromises()
  }
  const card = () => wrapper.find('[data-access-suggestion]')
  const focus = (id: string) => document.querySelector<HTMLElement>(`#${id}`)!.focus()
  return { api, wrapper, steer, card, focus, grant, setAccess, view: useViewStore(), history: useViewHistoryStore() }
}

export const board = (id: string): SteerAction => ({ kind: 'view', view: 'board', feature: id })
