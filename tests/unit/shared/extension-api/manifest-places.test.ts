/**
 * Die Plätze der Befehle einer Nutzer-Erweiterung (erweiterungen/28): `before` im selben Untermenü, `overview.before`
 * ein nicht ausgelassener Platz im selben Bereich, ein Kürzel mit Zusatztaste (nur Funktionstasten ohne).
 */
import { describe, expect, it } from 'vitest'
import { placeIssues, validUserKeys } from '@src/shared/extension-api/manifest-places'

describe('placeIssues (erweiterungen/28)', () => {
  it('before in einem anderen Untermenü ist ein Befund, im selben nicht', () => {
    expect(placeIssues({ a: { menu: 'view', before: 'open-folder' } })).toEqual(['contributes.commands.a.before'])
    expect(placeIssues({ a: { menu: 'file', before: 'open-folder' } })).toEqual([])
  })

  it('before und section gehen nur mit menu', () => {
    expect(placeIssues({ a: { before: 'open-folder', section: 'eigen' } })).toEqual([
      'contributes.commands.a.before',
      'contributes.commands.a.section'
    ])
  })

  it('overview.before: in einem anderen Bereich oder ausgelassen ist ein Befund', () => {
    const at = (area: string, before: string) => placeIssues({ a: { keys: 'Mod+Alt+K', overview: { area, before } } })
    expect(at('general', 'key-overview')).toEqual([])
    expect(at('search', 'key-overview')).toEqual(['contributes.commands.a.overview.before'])
    expect(at('panes', 'pane-split-right')).toEqual(['contributes.commands.a.overview.before'])
  })

  it('keys ohne overview ist ein Befund', () => {
    expect(placeIssues({ a: { keys: 'Mod+Alt+K' } })).toEqual(['contributes.commands.a.overview'])
  })
})

describe('validUserKeys (erweiterungen/28, Offen 2)', () => {
  it.each(['Mod+Alt+K', 'Control+Shift+1', 'Command+Alt+Left', 'Alt+F5', 'F7', 'Shift+F7', 'Mod+,'])(
    '%s gilt',
    (keys) => expect(validUserKeys(keys)).toBe(true)
  )

  it.each(['K', 'Shift+K', '/', 'Mod+Mod+K', 'Hyper+K', 'Mod+Alt+Enter', 'Mod+Alt+KK', `Mod+${'Alt+'.repeat(10)}K`])(
    '%s gilt nicht',
    (keys) => expect(validUserKeys(keys)).toBe(false)
  )

  it('je System: beide Seiten müssen gelten', () => {
    expect(validUserKeys({ darwin: 'Command+Alt+J', other: 'Control+Alt+J' })).toBe(true)
    expect(validUserKeys({ darwin: 'Command+Alt+J', other: 'J' })).toBe(false)
  })
})
