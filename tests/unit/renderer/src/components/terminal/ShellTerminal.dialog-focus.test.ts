// Nach „Terminal schließen“ aus dem Menü ⋯ und „Abbrechen“ bekommt das Terminal der Shell die Tastatur
// zurück (oberflaechen-architektur/74), wie das einer Session in `TerminalPane.dialog-focus.test.ts`.
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import EnvironmentDialogs from '@src/renderer/src/components/dialogs/EnvironmentDialogs.vue'
import ShellPane from '@src/renderer/src/components/terminal/ShellPane.vue'
import ShellTerminal from '@src/renderer/src/components/terminal/ShellTerminal.vue'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { browserFocus } from '@tests/unit/browser-focus'
import { mountWithApp } from '@tests/unit/mount'
import { coreOpen, laterApi } from './shell-core.testutil'
import { xterm } from './xterm.testutil'

vi.mock('@xterm/xterm', async () => ({ Terminal: (await import('./xterm.testutil')).FakeTerminal }))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit = vi.fn()
  }
}))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('@src/renderer/src/composables/use-terminal-font', () => ({ loadTerminalFont: () => Promise.resolve() }))
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }))

/** Kopfzeile, Terminal und Dialoge, wie `EnvironmentView.vue` sie zusammensetzt. */
const Host = defineComponent({
  setup() {
    const view = useViewStore()
    const field = ref<{ stage: HTMLElement | null }>()
    const target = computed(() => field.value?.stage ?? undefined)
    return () => [
      h(ShellPane, { ref: field, shellId: '1', pane: view.activePane!, current: true }),
      h(ShellTerminal, { shellId: '1', fullscreen: true, target: target.value }),
      h(EnvironmentDialogs)
    ]
  }
})

beforeEach(() => {
  xterm.instances.length = 0
  browserFocus()
})
afterEach(() => {
  vi.restoreAllMocks()
})

async function mounted() {
  const pinia = createPinia()
  setActivePinia(pinia)
  useShellsStore().openNew()
  const later = laterApi()
  const { wrapper, api } = mountWithApp(Host, {
    pinia,
    api: {
      host: { id: 'linux' },
      shell: { open: coreOpen(later.api), program: async () => ({ running: true, command: 'npm test' }) }
    },
    attach: true
  })
  later.holder.api = api
  await flushPromises()
  const terminal = xterm.instances[0]!
  const more = wrapper.get<HTMLButtonElement>('.shell-pane button.pane-more').element
  /** Beendet die Rückfrage mit „Abbrechen“. */
  const cancel = async (): Promise<void> => {
    await wrapper.get('.ask-dialog .actions button:last-child').trigger('click')
    await flushPromises()
    expect(wrapper.find('.ask-dialog').exists()).toBe(false)
  }
  return { wrapper, terminal, more, cancel }
}

it('„Terminal schließen“ aus ⋯ und „Abbrechen“: Das Terminal hat die Tastatur', async () => {
  const { wrapper, terminal, more, cancel } = await mounted()
  more.focus()
  more.click()
  await flushPromises()
  await wrapper.get('[data-command="pane-close-shell"]').trigger('click')
  await flushPromises()
  expect(wrapper.find('.ask-dialog').exists()).toBe(true)
  terminal.focused = false
  await cancel()
  expect(document.activeElement).not.toBe(more)
  expect(terminal.focused).toBe(true)
  wrapper.unmount()
})

it('nur ⋯ gibt den Fokus ab: Von einem anderen Knopf des Feldes geöffnet, liegt er nach „Abbrechen“ wieder dort', async () => {
  const { wrapper, terminal, cancel } = await mounted()
  const opener = wrapper.get<HTMLButtonElement>('.shell-pane .end button:not(.pane-more)').element
  opener.focus()
  terminal.focused = false
  void useEditingStore().ask({ message: 'Frage', choices: [{ id: 'cancel', label: 'Abbrechen' }], cancelId: 'cancel' })
  await flushPromises()
  await cancel()
  expect(document.activeElement).toBe(opener)
  expect(terminal.focused).toBe(false)
  wrapper.unmount()
})
