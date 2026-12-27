import { describe, expect, it } from 'vitest'
import { countLine } from '@src/shared/i18n/count-line'
import { designSystemApply as de } from '@src/shared/i18n/de/studio-design-system-apply'
import { designSystemApply as en } from '@src/shared/i18n/en/studio-design-system-apply'

describe('Ergebniszeile aus Zahlen (countLine)', () => {
  it('lässt Teile mit 0 weg und hält die Folge', () => {
    expect(
      countLine([
        [2, 'a'],
        [0, 'b'],
        [1, 'c']
      ])
    ).toBe('2 a · 1 c')
    expect(countLine([[0, 'a']])).toBe('')
  })

  it('nimmt für 1 die Einzahl, sonst die Mehrzahl, wenn ein Wort beide hat', () => {
    const word = ['wartet', 'warten'] as const
    expect(countLine([[1, word]])).toBe('1 wartet')
    expect(countLine([[2, word]])).toBe('2 warten')
  })

  it('„Auf alle übernehmen“ meldet das Ergebnis deutsch und englisch (design-systems/10)', () => {
    expect(de.result(2, 1, 0, 1)).toBe('2 gesendet · 1 wartet · 1 nicht gesendet')
    expect(de.result(0, 2, 1, 0)).toBe('2 warten · 1 ohne Session')
    expect(en.result(2, 1, 0, 1)).toBe('2 sent · 1 waiting · 1 not sent')
    expect(en.result(0, 2, 3, 0)).toBe('2 waiting · 3 no session')
    expect(en.result(0, 0, 3, 0)).toContain(en.preview.plan.skip)
  })
})
