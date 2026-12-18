/**
 * Gemeinsamer Aufbau der Tests zum Platzhalter von MainPages (workflow-board/56). Das Board-Modul kommt erst, wenn der
 * Test es freigibt: so lange lädt sein Code. Jeder Fall steht in einer eigenen Datei, damit `defineAsyncComponent` das
 * Board-Modul nicht schon aus einem anderen Fall kennt; früher lud jeder Fall MainPages nach `vi.resetModules()` neu,
 * und dieses Neuladen lief unter Last in die Frist des Tests (infrastructure/27).
 */
import { defineComponent, h, nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import MainPages from '@src/renderer/src/components/frame/MainPages.vue'
import { useViewStore } from '@src/renderer/src/stores/view'

export const gate = { release: (): void => undefined, ready: Promise.resolve() }

export function holdModule(): void {
  gate.ready = new Promise<void>((resolve) => (gate.release = resolve))
}

/** Was `vi.mock` für WorkflowView.vue liefert, sobald das Tor offen ist. */
export async function heldBoard() {
  await gate.ready
  return {
    __esModule: true,
    default: defineComponent({ name: 'WorkflowView', render: () => h('section', { class: 'stub-board' }) })
  }
}

export async function openBacklog(): Promise<ReturnType<typeof mountWithApp>['wrapper']> {
  const { wrapper } = mountWithApp(MainPages, {
    props: { environmentPath: '/projekt', hidden: false, showPanel: () => {} }
  })
  await useViewStore().navigate({ type: 'features' })
  await nextTick()
  return wrapper
}
