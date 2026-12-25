// Das Kontextmenü der Oberfläche (user-interface/05): Einträge aus dem Register, Tasten wie die Menüs an einem Knopf (`menuKey`).
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ContextMenu from '@src/renderer/src/components/ui/ContextMenu.vue'
import { menuEntries, sessionMenuCommands, type SessionMenuState } from '@src/shared/commands'
import { messagesFor } from '@src/shared/i18n'
import { toMenuItems } from '@src/renderer/src/menus/menu-items'

const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

const state: SessionMenuState = {
  place: 'tree',
  openable: true,
  canOpenBeside: false,
  renameBlocked: undefined,
  ended: false,
  resuming: false,
  startBlocked: undefined,
  stop: {},
  stopping: false,
  ticket: false,
  linked: false,
  linkable: false
}
const runs = {
  'session-open': vi.fn(),
  'session-new-tab': vi.fn(),
  'session-beside': vi.fn(),
  'session-right-sidebar': vi.fn(),
  'session-rename': vi.fn(),
  'session-archive': vi.fn(),
  'session-ticket': vi.fn(),
  'session-link': vi.fn(),
  'session-resume': vi.fn(),
  'session-stop': vi.fn()
}

async function mountMenu(focusFirst = true) {
  const items = toMenuItems(menuEntries(sessionMenuCommands, messagesFor('de'), state, 'win32'), runs)
  const { wrapper } = mountWithApp(ContextMenu, {
    props: { items, x: 10, y: 10, label: 'Session', focusFirst },
    attach: true
  })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

const focused = (): string | null | undefined => document.activeElement?.getAttribute('data-command')

describe('ContextMenu', () => {
  it('zeigt die Einträge des Registers mit Kennung, Kürzel, Sperre und Strich', async () => {
    const wrapper = await mountMenu()
    const entries = wrapper.findAll('[role="menuitem"]')
    expect(entries.map((entry) => entry.attributes('data-command'))).toEqual([
      'session-open',
      'session-new-tab',
      'session-beside',
      'session-rename',
      'session-stop',
      'session-archive'
    ])
    expect(entries[0]!.get('kbd').text()).toBe('Enter')
    expect(entries[2]!.attributes('aria-disabled')).toBe('true')
    expect(wrapper.findAll('[role="separator"]')).toHaveLength(2)
    await entries[2]!.trigger('click')
    expect(runs['session-beside']).not.toHaveBeenCalled()
    await entries[5]!.trigger('click')
    expect(runs['session-archive']).toHaveBeenCalledOnce()
  })

  it('Pfeile laufen im Kreis, Pos1 und Ende springen, ein Buchstabe sucht; Esc und Tab schließen mit Fokus zurück', async () => {
    const wrapper = await mountMenu()
    const menu = wrapper.get('[role="menu"]')
    expect(focused()).toBe('session-open')
    await menu.trigger('keydown', { key: 'ArrowUp' })
    expect(focused()).toBe('session-archive')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('session-open')
    await menu.trigger('keydown', { key: 'End' })
    expect(focused()).toBe('session-archive')
    await menu.trigger('keydown', { key: 'Home' })
    expect(focused()).toBe('session-open')
    await menu.trigger('keydown', { key: 'a' })
    expect(focused()).toBe('session-archive')
    await menu.trigger('keydown', { key: 'Escape' })
    await menu.trigger('keydown', { key: 'Tab' })
    expect(wrapper.emitted('close')).toEqual([[true], [true]])
  })

  it('setzt bei Mausöffnung den Fokus auf das Menü und erst per Pfeiltaste auf einen Eintrag', async () => {
    const wrapper = await mountMenu(false)
    const menu = wrapper.get('[role="menu"]')
    expect(document.activeElement).toBe(menu.element)
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('session-open')
  })
})
