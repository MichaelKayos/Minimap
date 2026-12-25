/** Das Schema des Baums: ein geschlossener Satz von Knoten; ein Fehler ist sichtbar, auch in einem Ast, den nichts erreicht. */
import { describe, expect, it } from 'vitest'
import { readBehavior } from '@src/shared/agents/model'
import { shippedAgent } from '@src/shared/agents/shipped'

const unanswered = { type: 'fact', predicate: 'message-unanswered' }
const invalid = { reason: 'behavior-invalid' }
const beside = (node: unknown) => ({ type: 'selector', children: [{ type: 'wait' }, node] })

describe('Verhalten als Daten', () => {
  it('nimmt den Baum des mitgelieferten Agenten an', () => {
    expect(readBehavior(shippedAgent.tree)).toEqual(shippedAgent.tree)
  })

  it.each([
    ['kein Knoten', undefined],
    ['unbekannter Knoten', { type: 'shout' }],
    ['noch nicht gebauter Knoten', { type: 'call', id: 'x', operation: 'sessions.start' }],
    ['unbekanntes Prädikat', { type: 'fact', predicate: 'moon-is-full' }],
    ['Sequenz ohne Kinder', { type: 'sequence', children: [] }],
    ['Antwort ohne Vorlage', { type: 'reply', id: 'x' }],
    ['Operation, die es nicht gibt', { type: 'read', id: 'x', operation: 'access.grant' }],
    ['Operation mit Bild', { type: 'read', id: 'x', operation: 'view.capture' }],
    ['zusätzliches Feld', { type: 'think', id: 'x', allowed: ['sessions.*'] }]
  ])('lehnt ab: %s', (_name, node) => {
    expect(readBehavior(beside(node))).toEqual(invalid)
  })

  it('lehnt eine doppelte Kennung ab: Zwei Wirkungen hätten denselben Schlüssel', () => {
    const think = { type: 'think', id: 'x' }
    expect(readBehavior({ type: 'selector', children: [think, think] })).toEqual(invalid)
  })

  it('lehnt ein Ereignis vor einem Knoten ab, der über den Takt hinaus wartet (Spike 70, Z8)', () => {
    const received = { type: 'fact', predicate: 'message-received' }
    const read = { type: 'read', id: 'view', operation: 'view.show' }
    const reply = { type: 'reply', id: 'offer', template: 'offer' }
    expect(readBehavior({ type: 'sequence', children: [received, read] })).toEqual(invalid)
    expect(readBehavior({ type: 'sequence', children: [received, reply] })).toMatchObject({ type: 'sequence' })
    expect(readBehavior({ type: 'sequence', children: [unanswered, read] })).toMatchObject({ type: 'sequence' })
  })
})
