import { describe, expect, it } from 'vitest'
import { appMenuCommands, runnableCommandIds } from '@src/shared/app-menu-commands'
import { acceleratorOf } from '@src/shared/command-keys'
import { commandKeys, menuEntries, uiCommands } from '@src/shared/commands'
import { messagesFor } from '@src/shared/i18n'

const de = messagesFor('de')
const en = messagesFor('en')

describe('Strg+F im Register (suche/07, Q13)', () => {
  it('sucht im Fenster nach Sessions und in Markdown, Chat, Features, Board und Inbox im jeweiligen Bereich', () => {
    expect(uiCommands['sessions-search']).toMatchObject({ keys: 'Mod+F', scope: 'window' })
    expect(uiCommands['sessions-search'].title(de)).toBe('Sessions suchen')
    expect(uiCommands['sessions-search'].title(en)).toBe('Search sessions')
    for (const host of ['darwin', 'win32', 'linux'] as const) {
      const keys = acceleratorOf('Mod+F', host)
      const taking = Object.entries(uiCommands).filter(
        ([, command]) => 'keys' in command && command.keys && acceleratorOf(command.keys, host) === keys
      )
      expect(taking.map(([id, command]) => `${id}@${'scope' in command ? command.scope : ''}`)).toEqual([
        'sessions-search@window',
        'document-find@markdown',
        'native-find@native-chat',
        'features-search@features',
        'board-search@board',
        'inbox-search@inbox'
      ])
    }
  })
})

describe('Mod+K im Register (suche/02, Q13)', () => {
  it('die Suche ist Mod+K im ganzen Fenster, als „Suchen“ im Menü', () => {
    expect(uiCommands['app-search']).toMatchObject({ keys: 'Mod+K', scope: 'window' })
    expect(commandKeys('darwin', 'app-search')).toBe('Command+K')
    expect(commandKeys('win32', 'app-search')).toBe('Control+K')
    expect(menuEntries({ 'app-search': uiCommands['app-search'] }, de, undefined, 'win32')[0]).toMatchObject({
      label: 'Suchen',
      keys: 'Control+K'
    })
    expect(uiCommands['app-search'].title(en)).toBe('Search')
  })

  it('aus der Suche ausführbar ist jeder Befehl des Menüs außer Untermenü und Häkchen (suche/02)', () => {
    expect(Object.keys(appMenuCommands).filter((id) => !runnableCommandIds.includes(id as never))).toEqual([
      'auto-save',
      'language'
    ])
  })
})
