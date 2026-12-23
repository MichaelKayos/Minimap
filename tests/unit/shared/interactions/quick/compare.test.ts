// Ticket 36: Das Blatt „Vergleich“ im Compose-Baum zeigt genau zwei Fassungen als Text nebeneinander; die Antwort ist
// die gewählte Fassung. Form und Fachregeln mit Pfad und Regel, Antwortprüfung über denselben Rückweg wie compose.
import compare from '@fixtures/agent-driven-interactions/quick/compare.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { COMPARE_TEXT_LIMIT } from '@src/shared/interactions/quick/compare-leaf'
import { composePayloadOf, leavesOf, valueFits } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { submitResponse } from '@src/shared/interactions/responses'
import { iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i36'), owner, ok(readCreateRequest(compare.example)))
const children = () => quickFrameOf(compare.example.content)!.compose!
const answer = (payload: unknown) => ({ eventId: 'e1', version: 1, kind: 'answer', payload })

describe('Vergleich: Form und Fachregeln', () => {
  it('liest das Beispiel als Blatt mit zwei Fassungen und Empfehlung', () => {
    expect(open()).toMatchObject({ level: 'compose', title: 'Welche Navigation passt besser?' })
    const [leaf] = leavesOf(children())
    expect(leaf).toMatchObject({ kind: 'compare', id: 'navigation', recommendedId: 'sidebar' })
  })

  it.each(compare.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(readCreateRequest({ requestKey: 'k1', content: row.content })).toEqual({
      reason: 'invalid_input',
      path: row.path,
      rule: row.rule
    })
  })

  it('weist einen Text über der Grenze ab', () => {
    const long = { id: 'b', label: 'B', text: 'x'.repeat(COMPARE_TEXT_LIMIT + 1) }
    const content = {
      type: 'compose',
      children: [{ kind: 'compare', id: 'c', label: 'C', versions: [{ id: 'a', label: 'A', text: 'a' }, long] }]
    }
    expect(readCreateRequest({ requestKey: 'k1', content })).toMatchObject({
      reason: 'invalid_input',
      path: '/content/children/0/versions/1/text'
    })
  })
})

describe('Vergleich: Antwort ist die gewählte Fassung', () => {
  it('nimmt eine der beiden Fassungen an', () => {
    expect(submitResponse(open(), answer(compare.answer), T0)).toMatchObject({ event: { payload: compare.answer } })
    expect(composePayloadOf(children(), compare.answer)).toEqual(compare.answer)
  })

  it('weist eine fremde Fassung und eine fehlende Wahl ab', () => {
    expect(submitResponse(open(), answer({ navigation: 'other' }), T0)).toEqual({
      reason: 'invalid_input',
      path: '/payload/navigation',
      rule: 'invalid_value'
    })
    expect(submitResponse(open(), answer({}), T0)).toEqual({
      reason: 'invalid_input',
      path: '/payload/navigation',
      rule: 'required'
    })
  })

  it('prüft den Wert gegen die IDs der Fassungen, nicht gegen ihren Text', () => {
    const [leaf] = leavesOf(children())
    expect(valueFits(leaf!, 'topbar')).toBe(true)
    expect(valueFits(leaf!, 'Kopfleiste')).toBe(false)
    expect(valueFits(leaf!, ['topbar'])).toBe(false)
  })
})
