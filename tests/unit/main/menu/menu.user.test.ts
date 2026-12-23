/**
 * Befehle der Nutzer-Erweiterungen im App-Menü (erweiterungen/28): Das Menü baut nur neu, wenn sich die Einträge
 * ändern (Signatur), und `toUser` schickt `app.user-command-requested` an die Seite, in der gewählt wurde.
 */
import { describe, expect, it, vi } from 'vitest'
import { app as appContract } from '@src/shared/contract/app'
import type { SettingKey } from '@src/shared/settings'
import { installMenu, type MenuParts } from '@src/main/menu/menu'
import type { MenuActions, MenuHost, MenuState, UserMenuEntry } from '@src/main/ports/menu-host'
import { localEvents } from '@src/main/page/local-events'
import { fakePage } from '@tests/fakes/connection'
import { switchesOff } from '@tests/support/switched-plugins'

const entry: UserMenuEntry = { id: 'zaehler.zaehlen', label: 'Zählen', menu: 'view', section: 'ext-zaehler' }

function setup(initial: readonly UserMenuEntry[]) {
  const current = { entries: initial }
  const changed = new Set<() => void>()
  const menus = {
    popup: vi.fn(),
    setAppMenu: vi.fn<(actions: MenuActions, state: MenuState) => void>(),
    setEnabled: vi.fn(),
    setChecked: vi.fn(),
    popupAppMenu: vi.fn()
  } satisfies MenuHost
  const focus = new Set<() => void>()
  const parts = {
    menus,
    platform: { id: 'linux' },
    appFiles: { info: () => ({ packaged: false, version: '1.0.0', runtime: '1' }), logFolder: () => '/logs' },
    settings: {
      get: (key: SettingKey) => (key === 'pluginSwitches' ? switchesOff([]) : false),
      set: vi.fn(),
      onSet: () => () => undefined
    },
    opener: { chooseEnvironment: vi.fn() },
    broadcast: vi.fn(),
    diagnostics: { diagnosticsRecording: () => false },
    host: { dialog: {}, shell: {} },
    windows: {},
    registry: { focusedPage: () => ({ id: 1 }), environmentOf: () => ({ path: '/a' }) },
    language: {
      languageSetting: () => 'system',
      setLanguageSetting: vi.fn(),
      onLanguageChanged: () => () => undefined
    },
    claudeReady: { ready: () => true, onChanged: () => () => undefined },
    events: localEvents(vi.fn()),
    log: { error: vi.fn() },
    shell: {
      on: (_name: string, listener: () => void) => (focus.add(listener), { dispose: () => void focus.delete(listener) })
    },
    userCommands: {
      commands: vi.fn(() => current.entries),
      onChanged: (listener: () => void) => (changed.add(listener), () => void changed.delete(listener))
    }
  } as unknown as MenuParts
  return { parts, menus, current, changed }
}

describe('installMenu mit Befehlen von Nutzern (erweiterungen/28)', () => {
  it('gibt die Einträge des Fensters vorn mit; baut nur bei anderer Signatur neu', () => {
    const { parts, menus, current, changed } = setup([entry])
    const menu = installMenu(parts)
    expect(menus.setAppMenu).toHaveBeenCalledOnce()
    expect(menus.setAppMenu.mock.calls[0]![1].user).toEqual([entry])
    for (const listener of changed) listener()
    expect(menus.setAppMenu).toHaveBeenCalledOnce()
    current.entries = [{ ...entry, label: 'Count' }]
    for (const listener of changed) listener()
    expect(menus.setAppMenu).toHaveBeenCalledTimes(2)
    expect(menus.setAppMenu.mock.calls[1]![1].user).toEqual([{ ...entry, label: 'Count' }])
    menu.dispose()
    expect(changed.size).toBe(0)
  })

  it('toUser schickt app.user-command-requested an die Seite, in der gewählt wurde; ohne Seite nichts', () => {
    const { parts, menus } = setup([entry])
    installMenu(parts).dispose()
    const actions = menus.setAppMenu.mock.calls[0]![0]
    const page = fakePage(3)
    actions.toUser?.({ page, checked: false }, 'zaehler.zaehlen')
    expect(page.send).toHaveBeenCalledWith(appContract.userCommandRequested.channel, 'zaehler.zaehlen')
    expect(() => actions.toUser?.({ page: null, checked: false }, 'zaehler.zaehlen')).not.toThrow()
  })
})
