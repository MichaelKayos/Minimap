import type { VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CostRowFigures from '@src/renderer/src/components/costs/CostRowFigures.vue'
import { mountWithApp } from '@tests/unit/mount'

/** `\s` deckt auch das geschützte Leerzeichen der Beträge ab. */
const plain = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Der Anteil, den der Balken zeichnet (`--ratio` am Füllstück). */
const ratioOf = (wrapper: VueWrapper) =>
  wrapper.get<HTMLElement>('.cost-bar .fill').element.style.getPropertyValue('--ratio')

describe('Zahlen einer Kostenzeile (kosten/06)', () => {
  it('zeigt Betrag, „Tokens · % des Ordners“ und den neutralen Balken', () => {
    const { wrapper } = mountWithApp(CostRowFigures, {
      props: { amount: { kind: 'known', usd: 12.5 }, tokens: 1_234_567, share: 0.25, shareOf: 'folder' }
    })
    expect(plain(wrapper.get('.amount').text())).toBe('12,50 $ geschätzt')
    expect(wrapper.get('.amount .visually-hidden').text()).toBe('geschätzt')
    expect(plain(wrapper.get('.sub').text())).toBe('1,2 Mio. Tokens · 25 % des Ordners')
    const bar = wrapper.get('.cost-bar')
    expect(bar.attributes('aria-hidden')).toBe('true')
    expect(ratioOf(wrapper)).toBe('0.25')
  })

  it('nennt einen unbekannten Preis in Worten und hält den Balken bei null', () => {
    const { wrapper } = mountWithApp(CostRowFigures, {
      props: { amount: { kind: 'unknown' }, tokens: 10, share: 0, shareOf: 'feature' }
    })
    expect(wrapper.get('.unknown').text()).toBe('Preis unbekannt')
    expect(wrapper.text()).not.toContain('0,00')
    expect(plain(wrapper.get('.sub').text())).toBe('10 Tokens · 0 % des Features')
    expect(ratioOf(wrapper)).toBe('0')
  })
})
