// Ticket 11: Ziffern wählen die sichtbare Option eines Bausteins; nie mit Modifikator oder während einer Komposition.
// Die technischen Daten der Vorschau eines Bausteins sind genau die Nutzlast, die sein Kurztyp sendet.
import { describe, expect, it } from 'vitest'
import { optionOfDigit } from '@src/renderer/src/interactions/block-keys'
import { technicalOf } from '@src/renderer/src/interactions/frame-words'
import type { AnswerSchema } from '@src/shared/interactions/answer-schema'
import type { FrameItem } from '@src/shared/interactions/frame'
import { quickAnswerOf, quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

const options = ['a', 'b', 'c']
const key = (pressed: string, more: Partial<Parameters<typeof optionOfDigit>[0]> = {}) => ({
  key: pressed,
  isComposing: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...more
})

describe('Ziffern im Baustein', () => {
  it('wählt mit 1–9 die Option an dieser Stelle', () => {
    expect(optionOfDigit(key('1'), options)).toBe('a')
    expect(optionOfDigit(key('3'), options)).toBe('c')
  })

  it.each([
    ['ohne Option an der Stelle', key('4')],
    ['mit 0', key('0')],
    ['mit Strg', key('1', { ctrlKey: true })],
    ['mit Cmd', key('1', { metaKey: true })],
    ['mit Alt', key('1', { altKey: true })],
    ['während einer Komposition', key('1', { isComposing: true })],
    ['mit einer Buchstabentaste', key('a')]
  ])('wählt nichts %s', (_name, event) => {
    expect(optionOfDigit(event, options)).toBeUndefined()
  })
})

describe('Technische Daten eines Bausteins', () => {
  const content = {
    type: 'choice',
    options: [
      { id: 'pilot', label: 'Pilotteam' },
      { id: 'all', label: 'Alle' }
    ]
  }
  const variant: AnswerSchema = { type: 'object', properties: { variant: { enum: ['pilot', 'all'] } } }

  it.each([
    ['ohne Nutzschema', undefined],
    ['mit eigenem Nutzschema', variant]
  ])('zeigen die Nutzlast des Kurztyps %s', (_name, schema) => {
    const shown = quickFrameOf(content, schema)!
    const item: FrameItem = {
      interactionId: 'i1',
      version: 1,
      sessionId: sid('s1'),
      state: 'pending',
      block: 'choice',
      question: shown.question,
      draft: 'all'
    }
    const payload = quickAnswerOf(content, { optionId: 'all' }, schema)
    expect(JSON.parse(technicalOf(item)!)).toEqual({ kind: 'answer', version: 1, payload })
  })
})
