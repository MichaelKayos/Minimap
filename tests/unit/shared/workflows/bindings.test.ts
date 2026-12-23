import { describe, it, expect } from 'vitest'
import { evaluateCondition, fillReferences, parseCondition, templateReferences } from '@src/shared/workflows/bindings'

describe('Begrenzte Ausdrücke im Workflow', () => {
  it('erkennt nur vollständige Platzhalter und lässt Markdown stehen', () => {
    expect(templateReferences('**{{ start.topic }}** und {{review.ok}}')).toEqual(['start.topic', 'review.ok'])
    expect(templateReferences('{{vars.bad.fn()}}')).toBeUndefined()
    expect(templateReferences('}}')).toBeUndefined()
  })
  it.each([
    'a.b()',
    'x == 1 || true',
    'x.y == 1;',
    'vars.x > "1"',
    'vars.x == {}',
    'vars.x == 1e500',
    'vars.x == "' + 'a'.repeat(1024) + '"'
  ])('verwirft %s', (text) => {
    expect(parseCondition(text)).toBeUndefined()
  })
  it.each(['== 2', '< 3', '> 1', '<= 2', '>= 2', '!= 3'])('vergleicht Zahlen mit %s', (expr) => {
    expect(evaluateCondition('vars.n ' + expr, new Map([['vars.n', 2]]))).toEqual({ matches: true })
    expect(evaluateCondition('vars.n ' + expr, new Map([['vars.n', Infinity]]))).toEqual({ reason: 'typeMismatch' })
  })
  it('vergleicht nur gleichartige Werte und blockiert fehlende Werte auch bei Ungleichheit', () => {
    expect(evaluateCondition('vars.n >= 2', new Map([['vars.n', 2]]))).toEqual({ matches: true })
    expect(evaluateCondition('start.s != "x"', new Map([['start.s', 'x']]))).toEqual({ matches: false })
    expect(evaluateCondition('vars.n != 2', new Map())).toEqual({ reason: 'invalidReference' })
    expect(evaluateCondition('vars.n == 2', new Map([['vars.n', '2']]))).toEqual({ reason: 'typeMismatch' })
    expect(evaluateCondition('script()', new Map())).toEqual({ reason: 'invalidCondition' })
  })
})

describe('fillReferences (cli-aufrufe/35)', () => {
  const values = new Map([
    ['start.feature', 'Board'],
    ['vars.n', '{{vars.m}}'],
    ['vars.m', '3'],
    ['review.ok', 'false']
  ])
  const resolve = (name: string) => {
    const value = values.get(name)
    return value === undefined ? ({ reason: 'unknown' } as const) : { value }
  }

  it('füllt start.*, vars.* und Ausgaben der Knoten in einem Durchgang, Leerraum in den Klammern zählt nicht', () => {
    expect(fillReferences('**{{ start.feature }}** {{vars.n}} {{review.ok}}', resolve)).toEqual({
      text: '**Board** {{vars.m}} false'
    })
  })

  it('unbekannt heißt kein Start; der erste Grund zählt', () => {
    expect(fillReferences('{{vars.x}} {{start.feature}}', resolve)).toEqual({ reason: 'unknown' })
    const invalid = (name: string) => (name === 'vars.a' ? ({ reason: 'invalid' } as const) : resolve(name))
    expect(fillReferences('{{vars.a}} {{vars.x}}', invalid)).toEqual({ reason: 'invalid' })
  })

  it('Vorlagenvariablen und unvollständige Paare sind kein gültiger Knotentext', () => {
    expect(fillReferences('{{branch}}', resolve)).toEqual({ reason: 'syntax' })
    expect(fillReferences('{{start.feature', resolve)).toEqual({ reason: 'syntax' })
    expect(fillReferences('ohne Platzhalter', resolve)).toEqual({ text: 'ohne Platzhalter' })
  })
})
