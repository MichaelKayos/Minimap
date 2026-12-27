/** Die Folge eines Untermenüs mit Einträgen von Nutzer-Erweiterungen (erweiterungen/28): `menuOrder` wirft nie. */
import { describe, expect, it } from 'vitest'
import { menuOrder } from '@src/shared/app-menu-commands'

describe('menuOrder (erweiterungen/28)', () => {
  const core = ['a', 'b', 'c']

  it('mit before vor seinem Eintrag, ohne am Ende', () => {
    const vorB = { id: 'x.vor-b', before: 'b' }
    const ende = { id: 'x.ende' }
    expect(menuOrder(core, [ende, vorB])).toEqual(['a', vorB, 'b', 'c', ende])
  })

  it('ein unbekanntes before steht am Ende, ohne Wurf', () => {
    const fremd = { id: 'x.fremd', before: 'gibt-es-nicht' }
    expect(menuOrder(core, [fremd])).toEqual(['a', 'b', 'c', fremd])
  })

  it('ohne Einträge von Nutzern bleibt die Folge des Kerns', () => {
    expect(menuOrder(core, [])).toEqual(core)
  })
})
