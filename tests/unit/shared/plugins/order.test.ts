import { describe, expect, it } from 'vitest'
import { definePlugin } from '@src/shared/plugins/define'
import { startOrder, switchedOrder } from '@src/shared/plugins/order'

// Probe-Erweiterungen nur mit dem, was die Folge braucht (erweiterungen/05, Q22).
const plugin = <const Id extends string, const U extends readonly string[]>(id: Id, uses: U) =>
  definePlugin({ id, uses, contract: {}, messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} })

describe('Abhängigkeiten zwischen Erweiterungen (erweiterungen/05, Q22)', () => {
  it('ohne Abhängigkeiten bleibt die Folge der Liste', () => {
    const order = startOrder([plugin('a', []), plugin('b', [])])
    expect(order.start).toEqual(['a', 'b'])
    expect([...order.states]).toEqual([
      ['a', { state: 'ready' }],
      ['b', { state: 'ready' }]
    ])
  })

  it('startet in Abhängigkeitsfolge: wer etwas nutzt, nach dem, was er nutzt', () => {
    const order = startOrder([plugin('chat', ['inbox']), plugin('inbox', ['store']), plugin('store', [])])
    expect(order.start).toEqual(['store', 'inbox', 'chat'])
  })

  it('fehlt eine, steht die Erweiterung als „braucht X“ und startet nicht, auch nicht, wer sie nutzt', () => {
    const order = startOrder([plugin('inbox', ['store']), plugin('chat', ['inbox']), plugin('free', [])])
    expect(order.start).toEqual(['free'])
    expect(order.states.get('inbox')).toEqual({ state: 'needs', missing: ['store'] })
    expect(order.states.get('chat')).toEqual({ state: 'needs', missing: ['inbox'] })
    expect(order.states.get('free')).toEqual({ state: 'ready' })
  })

  it('ein Zyklus scheitert: Seine Glieder starten nicht und nennen den Kreis', () => {
    const order = startOrder([plugin('a', ['b']), plugin('b', ['a']), plugin('c', ['a']), plugin('d', [])])
    expect(order.start).toEqual(['d'])
    expect(order.states.get('a')).toEqual({ state: 'cycle', cycle: ['a', 'b', 'a'] })
    expect(order.states.get('b')).toEqual({ state: 'cycle', cycle: ['b', 'a', 'b'] })
    expect(order.states.get('c')).toEqual({ state: 'needs', missing: ['a'] })
  })

  it('eine Erweiterung, die sich selbst nutzt, ist ein Zyklus', () => {
    expect(startOrder([plugin('a', ['a'])]).states.get('a')).toEqual({ state: 'cycle', cycle: ['a', 'a'] })
  })
})

describe('Abgeschaltete Erweiterungen (erweiterungen/07, Q11)', () => {
  it('eine abgeschaltete steht als „aus“ und startet nicht; die übrigen starten wie ohne Schalter', () => {
    const order = switchedOrder([plugin('a', []), plugin('b', [])], ['a'])
    expect(order.start).toEqual(['b'])
    expect(order.states.get('a')).toEqual({ state: 'off' })
    expect(order.states.get('b')).toEqual({ state: 'ready' })
  })

  it('wer eine abgeschaltete nutzt, steht als „braucht X“', () => {
    const order = switchedOrder([plugin('store', []), plugin('inbox', ['store'])], ['store'])
    expect(order.start).toEqual([])
    expect(order.states.get('inbox')).toEqual({ state: 'needs', missing: ['store'] })
  })

  it('unbekannte Kennungen in der Liste der abgeschalteten stören nicht', () => {
    expect(switchedOrder([plugin('a', [])], ['weg']).start).toEqual(['a'])
  })
})
