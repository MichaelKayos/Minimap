import { describe, expect, it } from 'vitest'
import CostAmount from '@src/renderer/src/components/costs/CostAmount.vue'
import CostBasis from '@src/renderer/src/components/costs/CostBasis.vue'
import CostSegmented from '@src/renderer/src/components/costs/CostSegmented.vue'
import CostSumLine from '@src/renderer/src/components/costs/CostSumLine.vue'
import { amountFigure } from '@src/renderer/src/costs/figures'
import { COST_RANGES, rangeChoice, type CostRange } from '@src/renderer/src/costs/range'
import { mountWithApp } from '@tests/unit/mount'

const plain = (text: string) =>
  text
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

describe('Betrag (kosten/06)', () => {
  it('zeigt einen unbekannten Preis als Wort, nie als 0,00 $', () => {
    const { wrapper } = mountWithApp(CostAmount, { props: { amount: { kind: 'unknown' } } })
    expect(plain(wrapper.text())).toBe('Preis unbekannt')
    expect(wrapper.get('.unknown').text()).toBe('Preis unbekannt')
    expect(wrapper.find('.visually-hidden').exists()).toBe(false)
  })

  it('setzt „+ unbekannt“ leise neben den bekannten Teil und sagt die Grundlage an', () => {
    const { wrapper } = mountWithApp(CostAmount, { props: { amount: { kind: 'partial', usd: 3 }, basis: 'reported' } })
    expect(plain(wrapper.text())).toBe('3,00 $ gemeldet + unbekannt')
    expect(wrapper.get('.visually-hidden').text()).toBe('gemeldet')
    expect(wrapper.get('.unknown').text()).toBe('+ unbekannt')
  })
})

describe('Einordnung unter der Summe (kosten/06)', () => {
  it('zeigt die zutreffenden Zeilen und meldet „Preis eintragen“ mit dem Modell', async () => {
    const { wrapper } = mountWithApp(CostBasis, {
      props: {
        flags: {
          prices: { custom: false, asOf: '2026-12-01' },
          unknown: { tokens: 400, models: [{ id: 'claude-fable-5-2', name: 'Fable 5.2' }], all: false },
          running: { kind: 'this' }
        }
      }
    })
    const lines = wrapper.findAll('p.cost-basis').map((line) => plain(line.text()))
    expect(lines).toEqual([
      'Geschätzt nach API-Preisen, Stand 1. Dezember 2026. Mit einem Abo zahlst du diesen Betrag nicht.',
      'Ohne 400 Tokens von Fable 5.2: Preis unbekannt. Preis eintragen',
      'Die Session läuft noch; die Summe wächst.'
    ])
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('enterPrice')).toEqual([['claude-fable-5-2']])
  })
})

describe('Summenzeile', () => {
  it('setzt Werte, Wörter und Hinweise nebeneinander, den Betrag mit leisem Unbekanntem', () => {
    const { wrapper } = mountWithApp(CostSumLine, {
      props: {
        figures: [
          amountFigure({ kind: 'partial', usd: 12 }, 'estimated'),
          { value: '1,2 Mio.', label: 'Tokens' },
          { value: '45', label: 'Werkzeugaufrufe', note: 'davon 2 fehlgeschlagen' }
        ]
      },
      slots: { default: '<p class="unten">Einordnung</p>' }
    })
    const figures = wrapper.findAll('.figure').map((figure) => plain(figure.text()))
    expect(figures).toEqual([
      '12,00 $ + unbekannt geschätzt',
      '1,2 Mio. Tokens',
      '45 Werkzeugaufrufe davon 2 fehlgeschlagen'
    ])
    expect(wrapper.get('.figure strong .unknown').text()).toBe('+ unbekannt')
    expect(wrapper.get('.unten').text()).toBe('Einordnung')
  })
})

describe('Wahl im Kopf (Zeitraum)', () => {
  it('ist eine Gruppe aus drei Knöpfen, der gewählte gedrückt; der Fokus bleibt nach dem Wechsel', async () => {
    const { wrapper } = mountWithApp(CostSegmented, {
      props: {
        choices: COST_RANGES,
        choiceLabel: (choice: string | number) => rangeChoice(choice as CostRange),
        label: 'Zeitraum',
        modelValue: 7 as CostRange,
        'onUpdate:modelValue': (range: string | number): void => void wrapper.setProps({ modelValue: range } as never)
      },
      attach: true
    })
    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Zeitraum')
    const buttons = wrapper.findAll('button')
    expect(buttons.map((button) => [button.text(), button.attributes('aria-pressed')])).toEqual([
      ['7 Tage', 'true'],
      ['30 Tage', 'false'],
      ['Alles', 'false']
    ])
    ;(buttons[2]!.element as HTMLElement).focus()
    await buttons[2]!.trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([['all']])
    expect(wrapper.findAll('button')[2]!.attributes('aria-pressed')).toBe('true')
    expect(document.activeElement).toBe(wrapper.findAll('button')[2]!.element)
  })
})
