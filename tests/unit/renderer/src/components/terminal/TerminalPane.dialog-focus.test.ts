// Nach „Umbenennen …“ und „Beenden …“ aus dem Menü ⋯ seines Feldes bekommt das Terminal die Tastatur
// zurück (oberflaechen-architektur/74): Weitertippen landet in der Session, nicht auf ⋯.
import { xterm } from './terminal-pane.testutil'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import EnvironmentDialogs from '@src/renderer/src/components/dialogs/EnvironmentDialogs.vue'
import PaneTerminal from '@src/renderer/src/components/terminal/PaneTerminal.vue'
import TerminalPane from '@src/renderer/src/components/terminal/TerminalPane.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'
import { browserFocus } from '@tests/unit/browser-focus'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

const alpha = session({ id: 'a', title: 'Alpha', location: 'app', status: 'free' })

/** Kopfzeile, Terminal und Dialoge, wie `EnvironmentView.vue` sie zusammensetzt, dazu ein Knopf außerhalb des Feldes. */
const Host = defineComponent({
  setup() {
    const view = useViewStore()
    const field = ref<{ stage: HTMLElement | null }>()
    const target = computed(() => field.value?.stage ?? undefined)
    return () => [
      h('button', { class: 'outside' }),
      h(PaneTerminal, {
        ref: field,
        sessions: [alpha],
        headed: true,
        sessionId: alpha.id,
        pane: view.activePane,
        placement: undefined,
        placementStyle: undefined,
        build: undefined,
        fade: 'steps'
      }),
      h(TerminalPane, { sessionId: alpha.id, fullscreen: true, target: target.value }),
      h(EnvironmentDialogs)
    ]
  }
})

beforeEach(() => {
  browserFocus()
})
afterEach(() => {
  vi.restoreAllMocks()
})

async function mounted() {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSessionsStore().$patch({ sessions: [alpha] } as never)
  useTerminalsStore().syncWithSessions([alpha])
  await useSessionPanesStore().open(sid('a'))
  const { wrapper, api } = mountWithApp(Host, {
    pinia,
    api: {
      host: { id: 'linux' },
      terminal: { attach: () => Promise.resolve({ ok: true, attached: true }) }
    },
    attach: true
  })
  useDialogsStore().follow()
  await flushPromises()
  const focus = xterm.instances[0]!.focus
  const more = wrapper.get<HTMLButtonElement>('.fullscreen button.pane-more').element
  return { wrapper, api, focus, more }
}
type Mounted = Awaited<ReturnType<typeof mounted>>

async function chooseFromMenu({ wrapper, more }: Mounted, command: string): Promise<void> {
  more.focus()
  more.click()
  await flushPromises()
  await wrapper.get(`[data-command="${command}"]`).trigger('click')
  await flushPromises()
}

const askToStop = async ({ api }: Mounted): Promise<void> => {
  api.emit('sessions.stopQuestion', { requestId: 1, message: 'Session „Alpha“ beenden?', detail: 'Sie bleibt.' })
  await flushPromises()
}

const cancel = async ({ wrapper }: Mounted): Promise<void> => {
  await wrapper.get('dialog .actions button.quiet').trigger('click')
  await flushPromises()
  expect(wrapper.find('dialog').exists()).toBe(false)
}

describe('Dialog aus dem Menü ⋯ eines Terminalfelds', () => {
  it('„Umbenennen …“ und „Abbrechen“: Das Terminal hat die Tastatur', async () => {
    const view = await mounted()
    await chooseFromMenu(view, 'pane-rename')
    expect(view.wrapper.find('.rename-dialog').exists()).toBe(true)
    view.focus.mockClear()
    await cancel(view)
    expect(view.focus).toHaveBeenCalled()
    expect(document.activeElement).not.toBe(view.more)
  })

  it('„Beenden …“ und „Abbrechen“: Das Terminal hat die Tastatur', async () => {
    const view = await mounted()
    await chooseFromMenu(view, 'pane-stop')
    await askToStop(view)
    expect(view.wrapper.find('.stop-question').exists()).toBe(true)
    view.focus.mockClear()
    await cancel(view)
    expect(view.focus).toHaveBeenCalled()
    expect(document.activeElement).not.toBe(view.more)
  })

  it('nur ⋯ gibt den Fokus ab: Von einem anderen Auslöser geöffnet, liegt er nach „Abbrechen“ wieder dort', async () => {
    const view = await mounted()
    const outside = view.wrapper.get<HTMLButtonElement>('button.outside').element
    // Ein anderer Knopf desselben Feldes und einer außerhalb. Ob das Terminal danach zugreift, sagt wie vorher
    // `focusStep`; das nachgebaute xterm nimmt den Fokus nicht wirklich.
    const close = view.wrapper.get<HTMLButtonElement>('.fullscreen .actions button:not(.pane-more)').element
    for (const opener of [close, outside]) {
      opener.focus()
      useDialogsStore().openRename(alpha)
      await flushPromises()
      await cancel(view)
      expect(document.activeElement).toBe(opener)
    }
  })

  it('das geschlossene Menü selbst lässt den Fokus auf ⋯', async () => {
    const view = await mounted()
    view.more.focus()
    view.more.click()
    await flushPromises()
    view.focus.mockClear()
    await view.wrapper.get('[role="menu"]').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(document.activeElement).toBe(view.more)
    expect(view.focus).not.toHaveBeenCalled()
  })
})
