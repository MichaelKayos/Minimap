import { describe, expect, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { contract } from '@src/shared/contract'
import { monitor } from '@src/shared/contract/monitor'
import { messagesFor } from '@src/shared/i18n'
import { commandPlaces } from '@src/shared/key-overview'
import { corePlugins } from '@src/shared/plugins'
import { corePluginsWithContract } from '@src/shared/plugins/contracts'
import { systemMonitorPlugin } from '@src/shared/plugins/system-monitor'
import {
  contractOf,
  iconsOf,
  menuCommandsOf,
  overviewPlacesOf,
  pageOptions,
  pagesOf,
  pageTitleOf,
  settingsOf
} from '@src/shared/plugins/registry'

describe('Systemmonitor als Kern-Erweiterung (erweiterungen/04)', () => {
  it('steht in der Liste der Kern-Erweiterungen', () => {
    expect(corePlugins.map(({ id }) => id)).toContain('system-monitor')
  })

  it('Bereich, Seite, Befehl, Symbol und Texte kommen aus seinem Eintrag, unter den alten Namen', () => {
    expect(contractOf(corePluginsWithContract)).toHaveProperty('monitor', monitor)
    expect(contract.monitor).toBe(monitor)
    expect(Object.keys(menuCommandsOf(corePlugins))).toContain('system-monitor')
    expect(overviewPlacesOf(corePlugins)).toHaveProperty('system-monitor', { area: 'general', before: 'app-search' })
    expect(iconsOf(corePlugins)).toHaveProperty('system-monitor', 'list')
    expect(pagesOf(corePlugins)).toContain('monitor')
    expect(pageOptions(corePlugins, 'monitor')).toMatchObject({ hidden: true })
    expect(pageTitleOf(corePlugins, 'monitor', messagesFor('de'))).toBe('Systemmonitor')
    expect(settingsOf([systemMonitorPlugin])).toEqual({})
  })

  it('der Menütext liegt im eigenen Katalog, nicht mehr unter „Diagnose“', () => {
    expect(messagesFor('de').systemMonitor.menu).toBe('Systemmonitor')
    expect(messagesFor('en').systemMonitor.menu).toBe('System Monitor')
    expect(messagesFor('de').menu.diagnostics).not.toHaveProperty('systemMonitor')
    expect(appMenuCommands['system-monitor'].title(messagesFor('de'))).toBe('Systemmonitor')
  })

  it('behält seinen Platz: im Menü vor der Aufzeichnung, in der Übersicht nach „Tastenkürzel“', () => {
    const menu = Object.keys(appMenuCommands)
    expect(menu.indexOf('system-monitor')).toBe(menu.indexOf('diagnostics-start') - 1)
    const places = Object.keys(commandPlaces)
    expect(places.indexOf('system-monitor')).toBe(places.indexOf('key-overview') + 1)
  })
})
