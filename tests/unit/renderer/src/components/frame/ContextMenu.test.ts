// Das Kontextmenü der Oberfläche (technik/140): Einträge aus dem Register, Tasten wie die Menüs an einem Knopf (`menuKey`).
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import ContextMenu from '../../../../../../src/renderer/src/components/frame/ContextMenu.vue'
import { menuEntries, sessionMenuCommands, type SessionMenuState } from '../../../../../../src/shared/commands'
import { messagesFor } from '../../../../../../src/shared/i18n'
import { toMenuItems } from '../../../../../../src/renderer/src/shell/menu-items'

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
  ticket: false
}
const runs = {
  'session-open': vi.fn(),
  'session-beside': vi.fn(),
  'session-rename': vi.fn(),
  'session-archive': vi.fn(),
  'session-ticket': vi.fn(),
  'session-resume': vi.fn(),
  'session-stop': vi.fn()
}

async function mountMenu() {
  const items = toMenuItems(menuEntries(sessionMenuCommands, messagesFor('de'), state, 'win32'), runs)
  const { wrapper } = mountWithApp(ContextMenu, { props: { items, x: 10, y: 10, label: 'Session' }, attach: true })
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
      'session-beside',
      'session-rename',
      'session-archive',
      'session-stop'
    ])
    expect(entries[0]!.get('kbd').text()).toBe('Enter')
    expect(entries[1]!.attributes('aria-disabled')).toBe('true')
    expect(wrapper.findAll('[role="separator"]')).toHaveLength(2)
    await entries[1]!.trigger('click')
    expect(runs['session-beside']).not.toHaveBeenCalled()
    await entries[3]!.trigger('click')
    expect(runs['session-archive']).toHaveBeenCalledOnce()
  })

  it('Pfeile laufen im Kreis, Pos1 und Ende springen, ein Buchstabe sucht; Esc und Tab schließen mit Fokus zurück', async () => {
    const wrapper = await mountMenu()
    const menu = wrapper.get('[role="menu"]')
    expect(focused()).toBe('session-open')
    await menu.trigger('keydown', { key: 'ArrowUp' })
    expect(focused()).toBe('session-stop')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('session-open')
    await menu.trigger('keydown', { key: 'End' })
    expect(focused()).toBe('session-stop')
    await menu.trigger('keydown', { key: 'Home' })
    expect(focused()).toBe('session-open')
    await menu.trigger('keydown', { key: 'a' })
    expect(focused()).toBe('session-archive')
    await menu.trigger('keydown', { key: 'Escape' })
    await menu.trigger('keydown', { key: 'Tab' })
    expect(wrapper.emitted('close')).toEqual([[true], [true]])
  })
})
