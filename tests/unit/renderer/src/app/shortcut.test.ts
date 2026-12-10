import { describe, expect, it, vi } from 'vitest'
import { messagesFor } from '../../../../../src/shared/i18n'
import { createFakeApi } from '../../../fake-api'

/**
 * `appShortcut` hängt am System der Brücke; dafür werden die Module je System
 * neu geladen, und die frisch geladene Fake-API (`tests/unit/api-module.ts`)
 * meldet dieses System.
 */
async function shortcutOn(host: 'win32' | 'darwin' | 'linux') {
  vi.resetModules()
  const { useFakeApi } = await import('../../../api-module')
  useFakeApi(createFakeApi({ host: { id: host } }))
  return (await import('../../../../../src/renderer/src/app/shortcut')).appShortcut
}

describe.each([
  { host: 'win32', mod: 'Ctrl', folder: 'Ctrl+Shift+O' },
  { host: 'linux', mod: 'Ctrl', folder: 'Ctrl+Shift+O' },
  { host: 'darwin', mod: 'Cmd', folder: 'Cmd+O' }
] as const)('Kürzel in den Tooltips unter $host', ({ host, mod, folder }) => {
  it.each(['de', 'en'] as const)('stehen auf %s hinter dem Text', async (language) => {
    const shortcut = await shortcutOn(host)
    const { environment } = messagesFor(language)
    const view = environment.view

    expect(shortcut.titled(view.switchFolder, 'openFolder')).toBe(`${view.switchFolder} (${folder})`)
    expect(shortcut.titled(view.backToGrid, 'backToGrid')).toBe(`${view.backToGrid} (${mod}+Shift+G)`)
    expect(shortcut.titled(environment.pane.splitRight, 'splitRight')).toBe(
      `${environment.pane.splitRight} (${mod}+Shift+D)`
    )
    expect(shortcut.titled(environment.pane.splitDown, 'splitDown')).toBe(
      `${environment.pane.splitDown} (${mod}+Shift+U)`
    )
    expect(view.newSessionHint(shortcut.command('newSession'), shortcut.command('newSessionDialog'))).toContain(
      `${mod}+N`
    )
    expect(view.newSessionHint(shortcut.command('newSession'), shortcut.command('newSessionDialog'))).toContain(
      `${mod}+Shift+N`
    )
  })

  it('der Hinweis „Neue Session“ nennt beide Kürzel in der Sprache', async () => {
    const shortcut = await shortcutOn(host)
    const now = shortcut.command('newSession')
    const options = shortcut.command('newSessionDialog')
    expect(messagesFor('de').environment.view.newSessionHint(now, options)).toBe(
      `Klick oder ${mod}+N startet sofort, Alt+Klick oder ${mod}+Shift+N öffnet die Optionen`
    )
    expect(messagesFor('en').environment.view.newSessionHint(now, options)).toBe(
      `Click or press ${mod}+N to start right away. Alt+click or ${mod}+Shift+N opens the options.`
    )
  })

  it('der Hinweis „Nächste Session“ nennt Strg+Umschalt+A bzw. Cmd+Shift+A', async () => {
    const shortcut = await shortcutOn(host)
    expect(shortcut.command('nextNeedsYou')).toBe(`${mod}+Shift+A`)
  })
})
