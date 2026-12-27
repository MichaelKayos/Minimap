// Quizregeln (agent-driven-interactions/27): Bewertung je Aufgabentyp in Hundertstelpunkten.
import { describe, expect, it } from 'vitest'
import { freeText, multiple, number, shortText, single, taskOf, trueFalse } from './quiz.testutil'

const partial = { perCorrect: 1, perWrong: 1, rounding: 'down', minPercent: 0, maxPercent: 100 }

describe('Einzelwahl', () => {
  it('gibt die volle Punktzahl nur für die richtige Option', () => {
    expect(taskOf(single, 'frist')).toEqual({ status: 'correct', score: 100, possible: 100 })
    expect(taskOf(single, 'abbruch')).toEqual({ status: 'wrong', score: 0, possible: 100 })
  })

  it('wertet eine unbekannte Option als falsch', () => {
    expect(taskOf(single, 'missing')).toMatchObject({ status: 'wrong', score: 0 })
  })
})

describe('Wahr/Falsch', () => {
  it('vergleicht den Wahrheitswert', () => {
    expect(taskOf(trueFalse, true)).toEqual({ status: 'correct', score: 100, possible: 100 })
    expect(taskOf(trueFalse, false)).toMatchObject({ status: 'wrong', score: 0 })
  })
})

describe('Mehrfachwahl', () => {
  it('verlangt ohne Teilpunkte die exakte Menge, unabhängig von der Reihenfolge', () => {
    expect(taskOf(multiple, ['b', 'a'])).toEqual({ status: 'correct', score: 200, possible: 200 })
    expect(taskOf(multiple, ['a'])).toMatchObject({ status: 'wrong', score: 0 })
    expect(taskOf(multiple, ['a', 'b', 'c'])).toMatchObject({ status: 'wrong', score: 0 })
  })

  it('gibt Teilpunkte nach Gewichtung und Abzug', () => {
    const task = { ...multiple, partial }
    expect(taskOf(task, ['a'])).toEqual({ status: 'partial', score: 100, possible: 200 })
    expect(taskOf(task, ['a', 'b', 'c'])).toEqual({ status: 'partial', score: 100, possible: 200 })
    expect(taskOf(task, ['a', 'b'])).toMatchObject({ status: 'correct', score: 200 })
  })

  it('hält Unter- und Obergrenze ein; der Abzug geht nie unter die Untergrenze', () => {
    const task = { ...multiple, partial: { ...partial, minPercent: 10, maxPercent: 80 } }
    expect(taskOf(task, ['c', 'd'])).toEqual({ status: 'wrong', score: 20, possible: 200 })
    expect(taskOf(task, ['a', 'b'])).toEqual({ status: 'correct', score: 160, possible: 200 })
    expect(taskOf({ ...multiple, partial }, ['a', 'c', 'd'])).toMatchObject({ status: 'wrong', score: 0 })
  })

  it('rundet ganzzahlig und reproduzierbar nach der festgelegten Art', () => {
    const thirds = { ...multiple, points: 1, options: [...multiple.options], correct: ['a', 'b', 'c'] }
    const round = (rounding: string, answer: string[]) =>
      taskOf({ ...thirds, partial: { ...partial, rounding } }, answer).score
    expect([round('down', ['a']), round('half_up', ['a']), round('up', ['a'])]).toEqual([33, 33, 34])
    expect([round('down', ['a', 'b']), round('half_up', ['a', 'b']), round('up', ['a', 'b'])]).toEqual([66, 67, 67])
    expect(round('half_up', ['a', 'b'])).toBe(round('half_up', ['b', 'a']))
  })

  it('zählt eine doppelt genannte Option einmal', () => {
    expect(taskOf({ ...multiple, partial }, ['a', 'a'])).toMatchObject({ score: 100 })
  })
})

describe('Kurztext', () => {
  it('normalisiert Groß- und Kleinschreibung und Leerraum wie festgelegt', () => {
    expect(taskOf(shortText, '  mcp ')).toMatchObject({ status: 'correct', score: 100 })
    const exact = { ...shortText, normalize: { ...shortText.normalize, case: 'exact', whitespace: 'exact' } }
    expect(taskOf(exact, 'mcp')).toMatchObject({ status: 'wrong' })
    expect(taskOf(exact, 'MCP ')).toMatchObject({ status: 'wrong' })
  })

  it('fasst inneren Leerraum zusammen', () => {
    const phrase = { ...shortText, accepted: ['model context protocol'] }
    expect(taskOf(phrase, 'Model \t Context\nProtocol')).toMatchObject({ status: 'correct' })
  })

  it('ignoriert diakritische Zeichen nur, wenn festgelegt', () => {
    const word = { ...shortText, accepted: ['Prüfspalte'] }
    expect(taskOf(word, 'prufspalte')).toMatchObject({ status: 'wrong' })
    const loose = { ...word, normalize: { ...word.normalize, diacritics: 'ignore' } }
    expect(taskOf(loose, 'prufspalte')).toMatchObject({ status: 'correct' })
  })

  it('faltet Groß- und Kleinschreibung nach der Sprache der Aufgabe', () => {
    const city = { ...shortText, accepted: ['IĞDIR'] }
    expect(taskOf({ ...city, normalize: { ...city.normalize, locale: 'tr' } }, 'ığdır')).toMatchObject({
      status: 'correct'
    })
    expect(taskOf(city, 'ığdır')).toMatchObject({ status: 'wrong' })
  })

  it('vergleicht kanonisch zusammengesetzte Zeichen gleich', () => {
    const word = { ...shortText, accepted: ['Prüfspalte'] }
    expect(taskOf(word, 'Prüfspalte')).toMatchObject({ status: 'correct' })
  })

  it('akzeptiert jede der vorgegebenen Lösungen', () => {
    const task = { ...shortText, accepted: ['MCP', 'Model Context Protocol'] }
    expect(taskOf(task, 'model context protocol')).toMatchObject({ status: 'correct' })
  })
})

describe('Zahl mit Einheit und Toleranz', () => {
  it('nimmt Werte innerhalb der Toleranz, Grenzen eingeschlossen, ohne Gleitkommafehler', () => {
    expect(taskOf(number, '2.5 s')).toMatchObject({ status: 'correct', score: 100 })
    expect(taskOf(number, '2.6 s')).toMatchObject({ status: 'correct' })
    expect(taskOf(number, '2.4s')).toMatchObject({ status: 'correct' })
    expect(taskOf(number, '2.61 s')).toMatchObject({ status: 'wrong' })
    const exact = { ...number, value: '0.3', tolerance: '0' }
    expect(taskOf(exact, '0.30 s')).toMatchObject({ status: 'correct' })
  })

  it('liest das Dezimaltrennzeichen wie festgelegt', () => {
    expect(taskOf(number, '2,5 s')).toMatchObject({ status: 'correct' })
    const point = { ...number, decimalSeparator: 'point' }
    expect(taskOf(point, '2,5 s')).toMatchObject({ status: 'wrong' })
    const comma = { ...number, decimalSeparator: 'comma' }
    expect(taskOf(comma, '2,5 s')).toMatchObject({ status: 'correct' })
    expect(taskOf(comma, '2.5 s')).toMatchObject({ status: 'wrong' })
  })

  it('verlangt eine der genannten Einheiten oder lässt sie weg, wenn erlaubt', () => {
    expect(taskOf(number, '2.5 sek')).toMatchObject({ status: 'correct' })
    expect(taskOf(number, '2.5 ms')).toMatchObject({ status: 'wrong' })
    expect(taskOf(number, '2.5')).toMatchObject({ status: 'wrong' })
    expect(taskOf({ ...number, unitRequired: false }, '2.5')).toMatchObject({ status: 'correct' })
  })

  it('weist Tausendertrennzeichen, Exponenten und Text als falsch ab', () => {
    const big = { ...number, value: '1000', tolerance: '0' }
    expect(taskOf(big, '1.000 s')).toMatchObject({ status: 'wrong' })
    expect(taskOf(big, '1e3 s')).toMatchObject({ status: 'wrong' })
    expect(taskOf(number, 'zweieinhalb s')).toMatchObject({ status: 'wrong' })
  })

  it('rechnet mit Vorzeichen', () => {
    const negative = { ...number, value: '-2.5' }
    expect(taskOf(negative, '-2.45 s')).toMatchObject({ status: 'correct' })
    expect(taskOf(negative, '2.5 s')).toMatchObject({ status: 'wrong' })
  })
})

describe('Manuell bewerteter Freitext', () => {
  it('bleibt ohne Bewertung offen und zählt bis dahin 0 Punkte', () => {
    expect(taskOf(freeText, 'Weil die Frist abläuft.')).toEqual({ status: 'pending', score: 0, possible: 300 })
  })
})
