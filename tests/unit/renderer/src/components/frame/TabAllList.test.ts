import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import TabBar from '@src/renderer/src/components/frame/TabBar.vue'

// Die Liste hängt am `body` (Teleport): Jeder Test beginnt ohne die des vorigen.
enableAutoUnmount(afterEach)

/** Drei Tabs: der lose mit dem Raster, ein fester mit der Session „Ticket 92“, vorn ein Workspace-Tab. */
async function mountBar() {
  // Ein echtes Teleport: Der Platzhalter der Tests baute die Liste bei jedem Zeichnen neu, samt Suchfeld.
  const mounted = mountWithApp(TabBar, { attach: true, stubs: { teleport: false } })
  const sessions = useSessionsStore()
  sessions.sessions = [session({ id: 'a', title: 'Ticket 92', status: 'needs-you' })]
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  await viewTabs.openInNewTab({ content: { kind: 'session', id: sid('a'), reading: false } })
  await viewTabs.showWorkspace()
  await flushPromises()
  return { ...mounted, view }
}

const list = () => document.body.querySelector<HTMLElement>('.tab-all-list')
const search = () => list()!.querySelector<HTMLInputElement>('input[type="search"]')!
const options = () => [...(list()?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
const titles = () => options().map((option) => option.querySelector('.tab-all-title')!.textContent)
const marked = () => options().findIndex((option) => option.getAttribute('aria-selected') === 'true')

async function key(target: HTMLElement, name: string): Promise<void> {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
  await flushPromises()
}

async function openList(wrapper: Awaited<ReturnType<typeof mountBar>>['wrapper']): Promise<HTMLElement> {
  const button = wrapper.get<HTMLButtonElement>('.tab-all')
  await button.trigger('click')
  await flushPromises()
  return button.element
}

describe('„Alle Tabs“ (app-rahmen/99)', () => {
  it('steht rechts nach „+“ und öffnet eine Liste mit Suchfeld; der Fokus steht darin', async () => {
    const { wrapper } = await mountBar()
    const buttons = wrapper.findAll('.tab-bar > button')
    expect(buttons.map((button) => button.attributes('aria-label'))).toEqual(['Neuer Workspace-Tab', 'Alle Tabs'])
    const button = await openList(wrapper)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(list()!.getAttribute('role')).toBe('dialog')
    expect(list()!.getAttribute('aria-label')).toBe('Alle Tabs')
    expect(document.activeElement).toBe(search())
    expect(search().getAttribute('aria-label')).toBe('Tabs suchen')
    expect(titles()).toEqual(['Sessions', 'Ticket 92', 'Workspace'])
  })

  it('das Suchfeld ist eine Combobox über der Liste: `aria-activedescendant` zeigt auf die gewählte Zeile', async () => {
    const { wrapper } = await mountBar()
    await openList(wrapper)
    const field = search()
    expect(field.getAttribute('role')).toBe('combobox')
    expect(field.getAttribute('aria-expanded')).toBe('true')
    expect(field.getAttribute('aria-autocomplete')).toBe('list')
    const listbox = list()!.querySelector('[role="listbox"]')!
    expect(field.getAttribute('aria-controls')).toBe(listbox.id)
    const active = field.getAttribute('aria-activedescendant')
    expect(active && document.getElementById(active)?.getAttribute('aria-selected')).toBe('true')
    expect(list()!.classList).toContain('picker-popover')
  })

  it('nennt den Status als Wort je Zeile und zeichnet den vorderen Tab aus', async () => {
    const { wrapper } = await mountBar()
    await openList(wrapper)
    const [, ticket, workspace] = options()
    expect(ticket!.querySelector('.tab-status-word')!.textContent).toBe('braucht dich')
    expect(ticket!.getAttribute('aria-label')).toBe('Ticket 92, Tab, braucht dich, Tab 2 von 3')
    expect(workspace!.querySelector('.tab-all-title')!.classList.contains('current')).toBe(true)
    expect(workspace!.getAttribute('aria-current')).toBe('true')
    expect(marked()).toBe(2)
  })

  it('filtert nach dem Titel ohne Rücksicht auf Groß und Klein; ohne Treffer steht „Keine Treffer“', async () => {
    const { wrapper } = await mountBar()
    await openList(wrapper)
    search().value = 'TICKET'
    search().dispatchEvent(new Event('input'))
    await flushPromises()
    expect(titles()).toEqual(['Ticket 92'])
    expect(marked()).toBe(0)
    search().value = 'xyz'
    search().dispatchEvent(new Event('input'))
    await flushPromises()
    expect(options()).toHaveLength(0)
    expect(list()!.querySelector('.tab-all-empty')!.textContent).toBe('Keine Treffer')
  })

  it('↑/↓ wandern im Kreis; Enter bringt den Tab nach vorn, schließt die Liste und fokussiert den Tab', async () => {
    const { wrapper } = await mountBar()
    await openList(wrapper)
    // Die markierte Zeile rollt in der Liste ins Bild.
    const scroll = vi.fn()
    options().forEach((option) => (option.scrollIntoView = scroll))
    await key(search(), 'ArrowDown')
    expect(marked()).toBe(0)
    await key(search(), 'ArrowUp')
    expect(marked()).toBe(2)
    await key(search(), 'ArrowUp')
    expect(marked()).toBe(1)
    expect(search().getAttribute('aria-activedescendant')).toBe(options()[1]!.id)
    expect(scroll.mock.contexts.at(-1)).toBe(options()[1])
    await key(search(), 'Enter')
    expect(list()).toBeNull()
    expect(useViewTabsStore().frontTab?.kind).toBe('kept')
    expect(document.activeElement).toBe(wrapper.get(`[data-tab="${useViewTabsStore().frontTab?.id}"]`).element)
  })

  it('Esc schließt die Liste und gibt den Fokus an den Knopf zurück; nichts wechselt', async () => {
    const { wrapper } = await mountBar()
    const front = useViewTabsStore().frontTab?.id
    const button = await openList(wrapper)
    await key(search(), 'Escape')
    expect(list()).toBeNull()
    expect(document.activeElement).toBe(button)
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(useViewTabsStore().frontTab?.id).toBe(front)
  })

  it('ein Klick daneben schließt die Liste; ein Klick auf eine Zeile zeigt ihren Tab', async () => {
    const { wrapper, view } = await mountBar()
    await openList(wrapper)
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(list()).toBeNull()
    await openList(wrapper)
    options()[0]!.click()
    await flushPromises()
    expect(list()).toBeNull()
    expect(view.view).toEqual({ kind: 'grid' })
  })
})
