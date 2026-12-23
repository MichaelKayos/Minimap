/**
 * Befehle der Nutzer-Erweiterungen im nativen Menü (erweiterungen/28): an ihrem Platz (`before`, sonst am Ende des
 * Untermenüs), in eigenem Abschnitt mit Strich, die Taste nur gezeigt (`registerAccelerator: false`), der Klick geht
 * an `toUser`; auf der Startseite aus.
 */
import type { MenuItemConstructorOptions } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { menuTemplate } from '@src/main/adapters/electron/menu-template'
import type { MenuState, UserMenuEntry } from '@src/main/ports/menu-host'
import { fakePage } from '@tests/fakes/connection'

const page = fakePage(7)
const actions = { toWindow: vi.fn(), run: vi.fn(), setLanguage: vi.fn(), toUser: vi.fn() }
const state = (user: readonly UserMenuEntry[], inEnvironment = true): MenuState => ({
  messages: messagesFor('de'),
  language: 'de',
  recording: false,
  inEnvironment,
  packaged: false,
  autoSave: false,
  sidebarCollapsed: false,
  user
})
const submenu = (template: MenuItemConstructorOptions[], label: string) =>
  template.find((item) => item.label === label)?.submenu as MenuItemConstructorOptions[]

const counted: UserMenuEntry = {
  id: 'zaehler.zaehlen',
  label: 'Zählen',
  accelerator: 'Control+Alt+K',
  menu: 'view',
  section: 'ext-zaehler'
}
const cleared: UserMenuEntry = {
  id: 'zaehler.leeren',
  label: 'Leeren',
  menu: 'file',
  section: 'ext-zaehler',
  before: 'open-folder'
}

describe('menuTemplate mit Befehlen von Nutzern (erweiterungen/28)', () => {
  const m = messagesFor('de').menu

  it('ohne before am Ende des Untermenüs, mit Strich davor; die Taste nur gezeigt', () => {
    const view = submenu(
      menuTemplate('linux', actions, state([counted]), () => page),
      m.view.label.linux
    )
    const last = view.at(-1)!
    expect(last).toMatchObject({ id: 'zaehler.zaehlen', label: 'Zählen', accelerator: 'Control+Alt+K' })
    expect(last.registerAccelerator).toBe(false)
    expect(view.at(-2)?.type).toBe('separator')
  })

  it('mit before vor seinem Eintrag des Kerns', () => {
    const file = submenu(
      menuTemplate('linux', actions, state([cleared]), () => page),
      m.file.label
    )
    const ids = file.map(({ id }) => id)
    expect(ids.indexOf('zaehler.leeren')).toBe(ids.indexOf('open-folder') - 2)
  })

  it('der Klick geht an toUser mit der Seite des Fensters; auf der Startseite aus', () => {
    const view = submenu(
      menuTemplate('linux', actions, state([counted]), () => page),
      m.view.label.linux
    )
    view.at(-1)!.click?.({} as never, {} as never, {} as never)
    expect(actions.toUser).toHaveBeenCalledWith({ page, checked: false }, 'zaehler.zaehlen')
    const start = submenu(
      menuTemplate('linux', actions, state([counted], false), () => page),
      m.view.label.linux
    )
    expect(start.at(-1)?.enabled).toBe(false)
  })
})
