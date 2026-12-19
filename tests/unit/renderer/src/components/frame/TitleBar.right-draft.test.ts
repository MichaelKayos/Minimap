import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, reactive } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import TitleBar from '@src/renderer/src/components/frame/TitleBar.vue'

// Die rechte Leiste wählt ihre Session über Bewegungen der Felder; hier steht nur, was sie zeigt.
const right = reactive<{ sessionId: string | undefined }>({ sessionId: undefined })
vi.mock('@src/renderer/src/stores/right-sidebar', () => ({ useRightSidebarStore: () => right }))
const { useRightDraft } = await import('@src/renderer/src/composables/use-right-draft')
const { useNativeChatStore } = await import('@src/renderer/src/stores/native-chat')

const environment = { name: 'Nordlicht', path: 'C:/projekte/Nordlicht' } as Environment
afterAll(() => vi.dynamicImportSettled())
let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
  right.sessionId = undefined
})

function mountBar(language: 'de' | 'en' = 'de') {
  const mounted = mountWithApp(TitleBar, {
    props: { environment },
    attach: true,
    language,
    api: { host: { id: 'win32' } },
    stubs: { ProjectSetup: true }
  })
  const scope = effectScope()
  scope.run(() => useRightDraft())
  unmount = () => {
    scope.stop()
    mounted.wrapper.unmount()
  }
  return mounted
}

describe('TitleBar: Schalter der rechten Leiste mit Entwurf (M15, D53)', () => {
  it('bei geschlossener Leiste zeigt er einen Chat-Entwurf sichtbar und im zugänglichen Namen', async () => {
    const { wrapper } = mountBar()
    const toggle = () => wrapper.get('.right-sidebar-toggle')
    expect(toggle().attributes('aria-label')).toBe('Rechte Seitenleiste')
    expect(toggle().find('.draft-word').exists()).toBe(false)
    right.sessionId = 'a'
    useNativeChatStore().draftFor('a' as never).text = 'Noch nicht gesendet'
    await nextTick()
    expect(toggle().attributes('aria-label')).toBe('Rechte Seitenleiste · Entwurf vorhanden')
    expect(toggle().attributes('title')).toBe('Rechte Seitenleiste · Entwurf vorhanden')
    expect(toggle().get('.draft-word').text()).toBe('Entwurf')
    expect(toggle().attributes('aria-expanded')).toBe('false')
    // Offen: Der Entwurf ist zu sehen, der Schalter trägt nur seinen Namen.
    await toggle().trigger('click')
    expect(toggle().attributes('aria-expanded')).toBe('true')
    expect(toggle().attributes('aria-label')).toBe('Rechte Seitenleiste')
    expect(toggle().find('.draft-word').exists()).toBe(false)
  })

  it('ein leerer Entwurf und eine andere Session ohne Entwurf zeigen nichts; auf Englisch „Draft“', async () => {
    const { wrapper } = mountBar('en')
    useNativeChatStore().draftFor('a' as never).text = 'Entwurf in a'
    right.sessionId = 'b'
    useNativeChatStore().draftFor('b' as never).text = '   '
    await nextTick()
    expect(wrapper.get('.right-sidebar-toggle').attributes('aria-label')).toBe('Right sidebar')
    right.sessionId = 'a'
    await nextTick()
    expect(wrapper.get('.right-sidebar-toggle').attributes('aria-label')).toBe('Right sidebar · draft present')
    expect(wrapper.get('.right-sidebar-toggle .draft-word').text()).toBe('Draft')
  })

  it('im schmalen Fenster bleibt die Schublade beim Wiederherstellen zu; der Schalter zeigt den Entwurf', async () => {
    const { wrapper } = mountBar()
    const drawer = useDrawerStore()
    // Breit war die Spalte offen; das Fenster wird schmal: Dort gilt die Schublade, und die ist zu (D53).
    drawer.toggleRight()
    expect(drawer.rightExpanded).toBe(true)
    drawer.narrow = true
    right.sessionId = 'a'
    useNativeChatStore().draftFor('a' as never).text = 'Entwurf'
    await nextTick()
    expect(drawer.rightDrawerVisible).toBe(false)
    expect(wrapper.get('.right-sidebar-toggle').attributes('aria-label')).toBe(
      'Rechte Seitenleiste · Entwurf vorhanden'
    )
    // Breit ist die Spalte wieder da, wie sie war: Der Schalter nennt keinen versteckten Entwurf.
    drawer.narrow = false
    await nextTick()
    expect(drawer.rightExpanded).toBe(true)
    expect(wrapper.get('.right-sidebar-toggle').attributes('aria-label')).toBe('Rechte Seitenleiste')
  })
})
