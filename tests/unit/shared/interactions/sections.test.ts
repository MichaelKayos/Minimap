// Ticket 17 (Q91): Teilersetzungen über Abschnitts-IDs. Ersetzt wird nur das adressierte Objekt; das Ergebnis
// wird wie ein ganzer Inhalt geprüft. Eine Wiederholung mit demselben requestKey ergibt keine zweite Fassung.
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import { describe, expect, it } from 'vitest'
import { EMPTY_BOOK, createInBook, reviseInBook } from '@src/shared/interactions/book'
import { applySections } from '@src/shared/interactions/sections'
import { readRevisionRequest } from '@src/shared/interactions/interaction'
import { choiceArgs, iid, ok, owner, T0 } from './interactions.testutil'

const content = compose.example.content as Record<string, unknown>

describe('applySections', () => {
  it('ersetzt nur den Abschnitt mit der ID und behält seine ID', () => {
    const next = ok(
      applySections(content, [
        { sectionId: 'track', content: { kind: 'choice', label: 'Kanal?', options: [{ id: 'beta', label: 'Beta' }] } }
      ])
    )
    const children = next.content['children'] as Record<string, unknown>[]
    expect(children[0]).toEqual({
      kind: 'choice',
      label: 'Kanal?',
      options: [{ id: 'beta', label: 'Beta' }],
      id: 'track'
    })
    expect(children[1]).toEqual((content['children'] as unknown[])[1])
  })

  it.each([
    ['eine unbekannte ID', [{ sectionId: 'nirgends', content: {} }], '/sections/0/sectionId', 'known_section'],
    [
      'eine andere ID im Ersatz',
      [{ sectionId: 'share', content: { id: 'days' } }],
      '/sections/0/content/id',
      'invalid_value'
    ],
    [
      'denselben Abschnitt zweimal',
      [
        { sectionId: 'share', content: { kind: 'slider', label: 'A', min: 0, max: 1 } },
        { sectionId: 'share', content: { kind: 'slider', label: 'B', min: 0, max: 1 } }
      ],
      '/sections/1/sectionId',
      'unique_ids'
    ]
  ])('weist %s ab', (_name, sections, path, rule) => {
    expect(applySections(content, sections)).toEqual({ reason: 'invalid_input', path, rule })
  })

  it('weist eine ID ab, die mehrfach vorkommt', () => {
    const twice = { type: 'x', children: [{ id: 'a' }, { id: 'a' }] }
    expect(applySections(twice, [{ sectionId: 'a', content: {} }])).toMatchObject({ rule: 'known_section' })
  })
})

describe('update_interaction mit sections', () => {
  const created = ok(createInBook(EMPTY_BOOK, owner, choiceArgs, { now: T0, newId: () => iid('i7') }))
  const update = (input: Record<string, unknown>) => ({
    requestKey: 'u1',
    interactionId: 'i7',
    baseVersion: 1,
    ...input
  })
  const relabel = [{ sectionId: 'all', content: { label: 'Alle im Team' } }]

  it('ergibt eine geprüfte neue Fassung; die Wiederholung ist dieselbe', () => {
    const revised = ok(reviseInBook(created.book, owner, update({ sections: relabel }), T0))
    expect(revised.interaction).toMatchObject({
      version: 2,
      content: { options: [{ id: 'pilot' }, { id: 'all', label: 'Alle im Team' }] }
    })
    const again = ok(reviseInBook(revised.book, owner, update({ sections: relabel }), T0))
    expect(again).toMatchObject({ repeated: true, interaction: { version: 2 } })
  })

  it('prüft das Ergebnis wie einen ganzen Inhalt', () => {
    const broken = [{ sectionId: 'all', content: { label: '' } }]
    expect(reviseInBook(created.book, owner, update({ sections: broken }), T0)).toMatchObject({
      reason: 'invalid_input'
    })
  })

  it('verlangt genau eines: ganzen Inhalt oder Teilersetzungen', () => {
    expect(readRevisionRequest(update({ sections: relabel, content: choiceArgs.content }))).toMatchObject({
      reason: 'invalid_input',
      path: '/sections'
    })
    expect(readRevisionRequest(update({}))).toMatchObject({ reason: 'invalid_input', path: '/content' })
  })

  it('meldet eine veraltete Basis vor jeder Prüfung des Abschnitts', () => {
    expect(
      reviseInBook(created.book, owner, update({ baseVersion: 4, sections: [{ sectionId: 'x', content: {} }] }), T0)
    ).toMatchObject({
      reason: 'conflict'
    })
  })
})
