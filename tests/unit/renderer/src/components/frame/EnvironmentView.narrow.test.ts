import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { environment, loadInbox, viewFor } from './EnvironmentView.testutil'

// Das Board lädt die Umgebung erst beim Öffnen nach (defineAsyncComponent); ein Stub nach Namen greift dort nicht.
vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

beforeAll(loadInbox)

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})
const view = viewFor((wrapper) => (mounted = wrapper))

/** Die Umgebung im schmalen Fenster (bis 760 px), Workspace mit dem Session-Baum gewählt, Schublade zu. */
async function narrowView() {
  const mounted = await view()
  const drawer = useDrawerStore()
  drawer.narrow = true
  useSidebarStore().setArea(environment.path, 'workspace')
  await flushPromises()
  return { ...mounted, drawer }
}

type Wrapper = Awaited<ReturnType<typeof view>>['wrapper']
async function click(wrapper: Wrapper, selector: string): Promise<void> {
  const button = wrapper.get<HTMLButtonElement>(selector)
  // Wie ein Klick mit der Maus: Der Knopf hat danach den Fokus.
  button.element.focus()
  await button.trigger('click')
  await flushPromises()
}
const escape = () => {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  window.dispatchEvent(event)
  return event
}

describe('EnvironmentView: schmales Fenster mit Ribbon und Schublade (app-rahmen/68)', () => {
  it('ein Bereich öffnet die Schublade mit seinem Inhalt und seiner Seite; der gewählte schließt sie und öffnet sie wieder', async () => {
    const { wrapper, drawer } = await narrowView()
    expect(drawer.visible).toBe(false)
    await click(wrapper, '#ribbon-inbox')
    expect(drawer.visible).toBe(true)
    expect(useSidebarStore().areaOf(environment.path)).toBe('inbox')
    expect(useViewStore().page).toBe('inbox')
    expect(wrapper.get('#environment-explorer').classes()).toContain('drawer-open')
    // Der Fokus bleibt im Ribbon (Clickdummy, Variante D).
    expect(document.activeElement).toBe(wrapper.get('#ribbon-inbox').element)

    await click(wrapper, '#ribbon-inbox')
    expect(drawer.visible).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('#ribbon-inbox').element)
    // Die gemerkte eingeklappte Seitenleiste des breiten Fensters bleibt unberührt.
    expect(useSidebarStore().collapsed).toBe(false)

    await click(wrapper, '#ribbon-inbox')
    expect(drawer.visible).toBe(true)
  })

  it('bei offener Schublade ist der Hauptbereich inert, das Ribbon nicht', async () => {
    const { wrapper } = await narrowView()
    await click(wrapper, '#ribbon-explorer')
    expect(wrapper.get('main.workspace').attributes('inert')).toBeDefined()
    expect(wrapper.get('nav.ribbon').attributes('inert')).toBeUndefined()
    expect(wrapper.get('#environment-explorer').attributes('inert')).toBeUndefined()
  })

  it('Escape schließt die über das Ribbon geöffnete Schublade, der Fokus steht auf dem gewählten Bereich', async () => {
    const { wrapper, drawer } = await narrowView()
    const focusToggle = vi.fn()
    drawer.handleFocus(focusToggle)
    await click(wrapper, '#ribbon-explorer')
    wrapper.get<HTMLElement>('#environment-explorer').element.focus()
    expect(escape().defaultPrevented).toBe(true)
    await nextTick()
    expect(drawer.visible).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('#ribbon-explorer').element)
    expect(focusToggle).not.toHaveBeenCalled()
  })

  it('ein Klick auf den Hintergrund schließt sie ebenso, der Fokus geht ans Ribbon', async () => {
    const { wrapper, drawer } = await narrowView()
    await click(wrapper, '#ribbon-workContexts')
    await wrapper.get('.sidebar-scrim').trigger('click')
    expect(drawer.visible).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('#ribbon-workContexts').element)
  })

  it('über den Knopf der Titelzeile geöffnet geht der Fokus wie bisher an den Knopf', async () => {
    const { wrapper, drawer } = await narrowView()
    const focusToggle = vi.fn()
    drawer.handleFocus(focusToggle)
    drawer.toggle()
    await flushPromises()
    expect(drawer.visible).toBe(true)
    // Mit dem gewählten Bereich.
    expect(useSidebarStore().areaOf(environment.path)).toBe('workspace')
    escape()
    expect(drawer.visible).toBe(false)
    expect(focusToggle).toHaveBeenCalledOnce()
    expect(document.activeElement).not.toBe(wrapper.get('#ribbon-workspace').element)
  })

  it('wird das Fenster breit, schließt die Schublade, und ein Klick auf den gewählten klappt wieder die Spalte', async () => {
    const { wrapper, drawer } = await narrowView()
    await click(wrapper, '#ribbon-explorer')
    expect(drawer.visible).toBe(true)
    drawer.narrow = false
    drawer.open = false
    await flushPromises()
    await click(wrapper, '#ribbon-explorer')
    expect(useSidebarStore().collapsed).toBe(true)
    expect(drawer.open).toBe(false)
  })
})
