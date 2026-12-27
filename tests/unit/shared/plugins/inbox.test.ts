/**
 * Die Agent Inbox als Kern-Erweiterung (erweiterungen/08): Vertrag, Texte, Kürzel und Ribbon-Bereich kommen aus
 * ihrem Eintrag, unter den alten Namen, Kanälen und Schlüsseln und an ihrem alten Platz.
 */
import { describe, expect, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { uiCommands } from '@src/shared/commands'
import { contract } from '@src/shared/contract'
import { inbox } from '@src/shared/contract/inbox'
import { inboxJobs } from '@src/shared/contract/inbox-jobs'
import { messagesFor } from '@src/shared/i18n'
import { commandPlaces } from '@src/shared/key-overview'
import { corePlugins } from '@src/shared/plugins'
import { inboxPlugin } from '@src/shared/plugins/inbox'
import {
  contractOf,
  iconsOf,
  pageOptions,
  pagesOf,
  pageTitleOf,
  ribbonAreasOf,
  settingsOf
} from '@src/shared/plugins/registry'
import { pluginRibbonAreas, RIBBON_AREAS } from '@src/shared/ribbon-areas'
import { inboxWithContract } from '@src/shared/plugins/inbox/contract'

describe('Agent Inbox als Kern-Erweiterung (erweiterungen/08)', () => {
  it('steht in der Liste der Kern-Erweiterungen, mit Namen aus ihrem Katalog', () => {
    expect(corePlugins.map(({ id }) => id)).toContain('inbox')
    expect(inboxPlugin.title?.(messagesFor('de'))).toBe('Inbox')
    expect(settingsOf([inboxPlugin])).toEqual({})
  })

  it('ihre fünf Vertragsbereiche stehen unter den alten Namen und Kanälen', () => {
    expect(Object.keys(contractOf([inboxWithContract]))).toEqual([
      'inbox',
      'inboxAccess',
      'inboxArtifacts',
      'inboxExchange',
      'inboxJobs'
    ])
    expect(contract.inbox).toBe(inbox)
    expect(contract.inboxJobs).toBe(inboxJobs)
    expect(contract.inbox.list.channel).toBe('inbox.list')
  })

  it('ihre Texte liegen unter den alten Schlüsseln im Katalog', () => {
    for (const language of ['de', 'en'] as const) {
      const m = messagesFor(language)
      expect(m.inbox.title).toBe('Inbox')
      expect(m.inboxProfile.roles).toBeDefined()
      // Die übrigen Texte der Profile laden erst mit der Inbox (use-inbox-profile-messages.ts).
      expect(m.inboxProfile).not.toHaveProperty('efforts')
    }
  })

  it('der Ribbon-Bereich kommt aus ihrem Eintrag und steht wie bisher vor Workflows', () => {
    expect(pluginRibbonAreas.map(({ id }) => id)).toContain('inbox')
    expect(ribbonAreasOf([inboxPlugin])).toMatchObject([
      { id: 'inbox', icon: 'inbox', overview: true, page: 'inbox', before: 'workflows' }
    ])
    expect(RIBBON_AREAS.indexOf('inbox')).toBe(RIBBON_AREAS.indexOf('workflows') - 1)
    expect(pagesOf(corePlugins)).toContain('inbox')
    expect(pageOptions(corePlugins, 'inbox')).toMatchObject({ filter: true })
    expect(pageTitleOf(corePlugins, 'inbox', messagesFor('en'))).toBe('Inbox')
  })

  it('„Gehe zu Inbox“ steht vor Workflows; in der Suche mit dem Symbol der Chats', () => {
    const menu = Object.keys(appMenuCommands)
    expect(menu.indexOf('go-inbox')).toBe(menu.indexOf('go-workflows') - 1)
    expect(appMenuCommands['go-inbox' as keyof typeof appMenuCommands].title(messagesFor('de'))).toBe('Inbox')
    expect(iconsOf(corePlugins)).toHaveProperty('go-inbox', 'chat')
  })

  it('„In der Inbox suchen“ behält Kürzel, Geltung und Platz in der Übersicht', () => {
    expect(uiCommands['inbox-search']).toMatchObject({ keys: 'Mod+F', scope: 'inbox' })
    const places = Object.keys(commandPlaces)
    expect(places.indexOf('inbox-search')).toBe(places.indexOf('go-backToGrid') - 1)
  })
})
