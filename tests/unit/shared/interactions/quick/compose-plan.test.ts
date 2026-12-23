// Ticket 43: Die Blätter Text und Plan im Compose-Baum. Text verlangt als Pflichtblatt ein sichtbares Zeichen, Plan
// eine Auswahl ohne Doppelung im Zeitrahmen, der ein Slider-Blatt desselben Baums nennen darf.
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { iid, ok, owner, T0 } from '../interactions.testutil'

const plan = {
  kind: 'plan',
  id: 'tasks',
  label: 'Aufgaben',
  items: [
    { id: 'a', label: 'A', minutes: 30 },
    { id: 'b', label: 'B', minutes: 45 }
  ],
  limit: { minutes: 60, leafId: 'time' }
}
const time = { kind: 'slider', id: 'time', label: 'Zeit', min: 30, max: 120, step: 15, optional: true }
const note = { kind: 'text', id: 'note', label: 'Notiz' }
const content = { type: 'compose', children: [time, plan, note] }
const open = () => openInteraction(iid('i1'), owner, ok(readCreateRequest({ requestKey: 'k1', content })))
const answer = (payload: unknown) => ({ eventId: 'e1', version: 1, kind: 'answer', payload })

describe('Compose mit Text und Plan', () => {
  it('nimmt Text und Plan an; der Zeitrahmen folgt dem gesetzten Slider', () => {
    expect(submitResponse(open(), answer({ tasks: ['b'], note: 'x' }), T0)).toMatchObject({ event: {} })
    const wider = { time: 90, tasks: ['b', 'a'], note: 'x' }
    expect(submitResponse(open(), answer(wider), T0)).toMatchObject({ event: { payload: wider } })
  })

  it.each([
    ['Plan über dem Zeitrahmen', { tasks: ['a', 'b'], note: 'x' }, '/payload/tasks', 'too_many'],
    ['leerer Plan', { tasks: [], note: 'x' }, '/payload/tasks', 'invalid_value'],
    ['Text nur Leerzeichen', { tasks: ['a'], note: '  ' }, '/payload/note', 'invalid_value']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })

  it('weist einen Zeitrahmen ab, der kein Slider-Blatt nennt', () => {
    const wrong = { type: 'compose', children: [note, { ...plan, limit: { minutes: 60, leafId: 'note' } }] }
    expect(readCreateRequest({ requestKey: 'k1', content: wrong })).toEqual({
      reason: 'invalid_input',
      path: '/content/children/1/limit/leafId',
      rule: 'known_option'
    })
  })

  it('weist doppelte Aufgaben-IDs im Plan ab', () => {
    const twice = { ...plan, items: [plan.items[0], plan.items[0]], limit: { minutes: 60 } }
    expect(readCreateRequest({ requestKey: 'k1', content: { type: 'compose', children: [twice] } })).toEqual({
      reason: 'invalid_input',
      path: '/content/children/0/items/1/id',
      rule: 'unique_ids'
    })
  })
})
