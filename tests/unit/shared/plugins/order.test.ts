import { describe, expect, it } from 'vitest'
import { definePlugin } from '@src/shared/plugins/define'
import { effectiveDisabled, startOrder, switchedOff, switchedOrder } from '@src/shared/plugins/order'

// Probe-Erweiterungen nur mit dem, was die Folge braucht (erweiterungen/05, Q22).
const plugin = <const Id extends string, const U extends readonly string[]>(id: Id, uses: U) =>
  definePlugin({ id, uses, contract: {}, messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} })
/** Eine feste Erweiterung (architecture/130): ohne Schalter in der Liste. */
const fixed = <const Id extends string>(id: Id) =>
  definePlugin({
    id,
    switch: 'fixed',
    contract: {},
    messages: { de: {}, en: {} },
    settings: {},
    menuCommands: {},
    pages: {}
  })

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

describe('Schalter mit Vorgabe (erweiterungen/37)', () => {
  const probe = (defaultSwitch: 'on' | 'off') =>
    definePlugin({
      id: 'probe',
      defaultSwitch,
      contract: {},
      messages: { de: {}, en: {} },
      settings: {},
      menuCommands: {},
      pages: {}
    })

  it('Vorgabe aus: nie gesetzt aus, ausdrücklich an läuft', () => {
    expect(switchedOff([probe('off')], {})).toEqual(['probe'])
    expect(switchedOff([probe('off')], { probe: 'on' })).toEqual([])
    expect(switchedOrder([probe('off')], switchedOff([probe('off')], {})).states.get('probe')).toEqual({ state: 'off' })
  })

  it('ohne Vorgabe an; ausdrücklich aus ist aus', () => {
    expect(switchedOff([plugin('a', [])], {})).toEqual([])
    expect(switchedOff([plugin('a', [])], { a: 'off' })).toEqual(['a'])
  })

  it('eine geänderte Vorgabe erreicht einen nie gesetzten Schalter, ein gesetzter bleibt', () => {
    expect(switchedOff([probe('on')], {})).toEqual([])
    expect(switchedOff([probe('on')], { probe: 'off' })).toEqual(['probe'])
  })

  it('Kennungen ohne Erweiterung in der Liste (Nutzer) zählen nur mit ausdrücklichem „aus“', () => {
    expect(switchedOff([probe('off')], { zaehler: 'off', andere: 'on' })).toEqual(['zaehler', 'probe'])
  })
})

describe('Feste Erweiterungen (architecture/130)', () => {
  it('ein gespeichertes „aus“ für eine feste hat keine Wirkung: Sie und wer sie nutzt starten', () => {
    // Der Nutzer steht vor ihr in der Liste: Er startet trotzdem nach ihr.
    const order = switchedOrder([plugin('worktrees', ['git']), fixed('git')], ['git'])
    expect(order.start).toEqual(['git', 'worktrees'])
    expect(order.states.get('git')).toEqual({ state: 'ready' })
    expect(order.states.get('worktrees')).toEqual({ state: 'ready' })
  })

  it('schlug ihr Start fehl, zählt das trotzdem: Wer sie nutzt, braucht sie', () => {
    const order = switchedOrder([plugin('worktrees', ['git']), fixed('git')], ['git'], ['git'])
    expect(order.start).toEqual([])
    expect(order.states.get('git')).toEqual({ state: 'off' })
    expect(order.states.get('worktrees')).toEqual({ state: 'needs', missing: ['git'] })
  })

  it('ein „aus“ im Schalter der Liste gilt für eine feste nicht (erweiterungen/37)', () => {
    expect(switchedOff([plugin('a', []), fixed('git')], { a: 'off', git: 'off' })).toEqual(['a'])
  })

  it('die wirksam abgeschalteten: ohne feste, unbekannte bleiben stehen', () => {
    expect(effectiveDisabled([plugin('a', []), fixed('git')], ['a', 'git', 'weg'])).toEqual(['a', 'weg'])
  })
})
