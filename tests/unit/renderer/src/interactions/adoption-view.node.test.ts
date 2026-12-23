// Ticket 16: Die Zusammenfassung im Rahmen nennt Annahmen, Abweichungen und offene Punkte getrennt, leere Gruppen
// fallen weg; jedes Problem der Übernahme hat ein Wort.
import quick from '@fixtures/agent-driven-interactions/quick/grilling.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { adoptionProblemWord, summarySectionsOf } from '@src/renderer/src/interactions/adoption-view'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import { grillingFrameSchema } from '@src/shared/interactions/quick/grilling-steps'

const grilling = v.parse(grillingFrameSchema, quick.example.content)

describe('Zusammenfassung im Rahmen', () => {
  it('trennt die Gruppen und lässt leere weg', () => {
    const sections = summarySectionsOf(
      grilling,
      [
        { stepId: 'audience', optionId: 'all' },
        { stepId: 'start', optionId: 'monday', comment: 'Mit Ansage' }
      ],
      de
    )
    expect(sections).toEqual([
      {
        group: 'assumed',
        title: 'Annahmen',
        rows: [{ stepId: 'start', name: 'Starttag', answer: 'Montag', comment: 'Kommentar: Mit Ansage' }]
      },
      {
        group: 'deviated',
        title: 'Abweichungen',
        rows: [{ stepId: 'audience', name: 'Zielgruppe', answer: 'Alle Nutzer', recommended: 'Empfehlung: Pilotteam' }]
      },
      { group: 'open', title: 'Offene Punkte', rows: [{ stepId: 'feedback', name: 'Rückmeldungen' }] }
    ])
  })

  it('nennt eigenen Text als Abweichung mit Empfehlung', () => {
    const [section] = summarySectionsOf(
      grilling,
      [
        { stepId: 'audience', text: 'Erst intern' },
        { stepId: 'feedback', optionId: 'inbox' }
      ],
      de
    ).filter((each) => each.group === 'deviated')
    expect(section?.rows).toEqual([
      {
        stepId: 'audience',
        name: 'Zielgruppe',
        answer: 'Eigene Antwort: Erst intern',
        recommended: 'Empfehlung: Pilotteam'
      }
    ])
  })

  it('hat für jedes Problem ein Wort', () => {
    expect(adoptionProblemWord('changed', de)).toBe('Datei geändert, Vorschau neu berechnet')
    expect(adoptionProblemWord('unauthorized', de)).toBe('Ziel außerhalb des Projekts')
    expect(adoptionProblemWord('limit_exceeded', de)).toBe('Übernahme nicht möglich')
  })
})
