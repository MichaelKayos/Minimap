import { describe, expect, it } from 'vitest'
import CostDayHistory from '@src/renderer/src/components/costs/CostDayHistory.vue'
import type { CostDay } from '@src/renderer/src/costs/day-history'
import { mountWithApp } from '@tests/unit/mount'

const plain = (text: string | null | undefined) => (text ?? '').replace(/\u00a0/g, ' ')
const day = (date: string, usd: number, tokens: number): CostDay => ({
  day: date,
  amount: { kind: 'known', usd },
  tokens
})
const days = [day('2026-12-06', 1, 100), day('2026-12-07', 4, 4000), day('2026-12-08', 0, 0)]

function mountHistory(props: Record<string, unknown> = {}) {
  const { wrapper } = mountWithApp(CostDayHistory, { props: { days, range: 7, ...props }, attach: true })
  return wrapper
}

const bars = (wrapper: ReturnType<typeof mountHistory>) => wrapper.findAll('button.day')
const focused = () => document.activeElement?.getAttribute('aria-label')

describe('Verlauf je Tag (kosten/06)', () => {
  it('ist eine benannte Gruppe mit einem Tabstopp, dem jüngsten Tag', () => {
    const wrapper = mountHistory()
    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Geschätzte Kosten je Tag, letzte 7 Tage')
    expect(bars(wrapper).map((bar) => bar.attributes('tabindex'))).toEqual(['-1', '-1', '0'])
  })

  it('nennt je Balken Tag, Betrag und Tokens', () => {
    const wrapper = mountHistory()
    expect(bars(wrapper).map((bar) => plain(bar.attributes('aria-label')))).toEqual([
      'So., 6. Dez.: 1,00 $ geschätzt, 100 Tokens',
      'Mo., 7. Dez.: 4,00 $ geschätzt, 4000 Tokens',
      'Di., 8. Dez.: keine Tokens'
    ])
  })

  it('wählt mit Pfeilen, Pos1 und Ende einen Tag, der Fokus wandert mit; Esc hebt die Wahl auf', async () => {
    const wrapper = mountHistory()
    const last = bars(wrapper)[2]!
    ;(last.element as HTMLElement).focus()
    await last.trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.emitted('update:selected')).toEqual([['2026-12-07']])
    expect(plain(focused())).toMatch(/^Mo\., 7\. Dez\./)
    await bars(wrapper)[1]!.trigger('keydown', { key: 'Home' })
    expect(plain(focused())).toMatch(/^So\., 6\. Dez\./)
    await bars(wrapper)[0]!.trigger('keydown', { key: 'End' })
    expect(wrapper.emitted('update:selected')?.at(-1)).toEqual(['2026-12-08'])
    expect(bars(wrapper)[2]!.attributes('aria-pressed')).toBe('true')
    expect(bars(wrapper).map((bar) => bar.attributes('tabindex'))).toEqual(['-1', '-1', '0'])
    await bars(wrapper)[2]!.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('update:selected')?.at(-1)).toEqual([null])
    expect(bars(wrapper)[2]!.attributes('aria-pressed')).toBe('false')
    expect(plain(focused())).toMatch(/^Di\., 8\. Dez\./)
  })

  it('lässt Esc ohne Wahl durch und folgt einer Wahl von außen', async () => {
    const wrapper = mountHistory({ selected: '2026-12-06' })
    expect(bars(wrapper).map((bar) => bar.attributes('tabindex'))).toEqual(['0', '-1', '-1'])
    await wrapper.setProps({ selected: null })
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true })
    bars(wrapper)[0]!.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })

  it('wählt einen Tag per Klick und zeigt ihn über den Balken', async () => {
    const wrapper = mountHistory()
    expect(plain(wrapper.get('.reading').text())).toBe('Höchster Tag: 7. Dez., 4,00 $')
    await bars(wrapper)[0]!.trigger('click')
    expect(wrapper.emitted('update:selected')).toEqual([['2026-12-06']])
    expect(plain(wrapper.get('.reading').text())).toBe('So., 6. Dez.: 1,00 $ geschätzt, 100 Tokens')
  })

  it('misst auf Wunsch Tokens', () => {
    const wrapper = mountHistory({ measure: 'tokens' })
    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Tokens je Tag, letzte 7 Tage')
    expect(plain(wrapper.get('.reading').text())).toBe('Höchster Tag: 7. Dez., 4000 Tokens')
  })

  it('zeigt einen leeren Zeitraum mit letztem aktivem Tag und „Alles anzeigen“', async () => {
    const wrapper = mountHistory({ days: [day('2026-12-08', 0, 0)], lastActiveDay: '2026-11-02' })
    expect(wrapper.find('[role="group"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Keine Tokens in den letzten 7 Tagen')
    expect(wrapper.text()).toContain('Zuletzt aktiv am 2. November 2026.')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('showAll')).toHaveLength(1)
  })

  it('spricht Englisch', () => {
    const { wrapper } = mountWithApp(CostDayHistory, { props: { days, range: 30 }, language: 'en' })
    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Estimated costs by day, last 30 days')
    expect(plain(wrapper.findAll('button.day')[1]!.attributes('aria-label'))).toBe(
      'Mon, Dec 7: $4.00 estimated, 4K tokens'
    )
  })
})
