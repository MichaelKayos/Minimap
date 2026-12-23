/**
 * Der Zähler eines Ribbon-Bereichs einer Nutzer-Erweiterung (erweiterungen/29, Kriterium 4): Was das Bündel gibt, ist
 * fremd; nur ganze Zahlen ab 0 und ein Wort aus dem eigenen Katalog ergeben einen Zähler, mit der Sprache des Worts.
 */
import { describe, expect, it } from 'vitest'
import { readCount } from '@src/renderer/src/extensions/user-counts'
import mitRibbon from '@fixtures/erweiterungen/manifeste/gueltig/mit-ribbon.json'
import { userProbe } from '@tests/support/user-probe'

const plugin = userProbe(mitRibbon)

describe('readCount (erweiterungen/29)', () => {
  it('Zahlen bleiben, das Wort kommt als Text der Sprache mit `lang`; ein englischer Rückfall trägt `en`', () => {
    expect(readCount(plugin, { needs: 2 }, 'de')).toEqual({ needs: 2 })
    expect(readCount(plugin, { count: 3, word: 'open' }, 'de')).toEqual({ count: 3, word: 'offen', lang: 'de' })
    expect(readCount(plugin, { word: 'stack' }, 'de')).toEqual({ word: 'Stack', lang: 'en' })
    expect(readCount(plugin, { word: 'open' }, 'en')).toEqual({ word: 'open', lang: 'en' })
    expect(readCount(plugin, {}, 'de')).toEqual({})
  })

  it('ein Wort außerhalb des Katalogs, eine negative oder gebrochene Zahl oder kein Objekt: kein Zähler', () => {
    expect(readCount(plugin, { word: 'fremd' }, 'de')).toBeUndefined()
    expect(readCount(plugin, { needs: -1 }, 'de')).toBeUndefined()
    expect(readCount(plugin, { count: 1.5 }, 'de')).toBeUndefined()
    expect(readCount(plugin, 'drei', 'de')).toBeUndefined()
    expect(readCount(plugin, undefined, 'de')).toBeUndefined()
  })
})
