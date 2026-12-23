// Ticket 16: Die Zusammenfassung einer Fragerunde trennt Annahmen, Abweichungen und offene Punkte; nur aktive
// Antworten zählen. Der Abschnitt für die Spezifikation entsteht aus derselben Rechnung.
import quick from '@fixtures/agent-driven-interactions/quick/grilling.json'
import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import type { GrillingAnswer } from '@src/shared/interactions/quick/grilling-round'
import type { GrillingFrame } from '@src/shared/interactions/quick/grilling-steps'
import { grillingRecordOf, grillingSummaryOf } from '@src/shared/interactions/quick/grilling-summary'

const frame = quick.example.content as GrillingFrame
const words = de.interactions.adoption.record

const ids = (entries: readonly { stepId: string }[]) => entries.map((entry) => entry.stepId)

describe('Zusammenfassung der Fragerunde', () => {
  it('trennt Annahmen, Abweichungen und offene Punkte', () => {
    const answers: GrillingAnswer[] = [
      { stepId: 'audience', optionId: 'pilot' },
      { stepId: 'feedback', text: 'Beides, je nach Schwere' },
      { stepId: 'duration', optionId: 'two', comment: 'Ferien beachten' }
    ]
    const summary = grillingSummaryOf(frame, answers)
    expect(ids(summary.assumed)).toEqual(['audience'])
    expect(ids(summary.deviated)).toEqual(['feedback', 'duration'])
    expect(summary.decided).toEqual([])
    expect(summary.open).toEqual([])
  })

  it('nennt eine aktive Frage ohne Antwort als offenen Punkt', () => {
    const summary = grillingSummaryOf(frame, [{ stepId: 'audience', optionId: 'all' }])
    expect(ids(summary.open)).toEqual(['feedback', 'start'])
  })

  it('lässt eine Antwort auf dem inaktiven Zweig samt Kommentar weg', () => {
    const answers: GrillingAnswer[] = [
      { stepId: 'audience', optionId: 'all' },
      { stepId: 'feedback', optionId: 'inbox' },
      { stepId: 'duration', optionId: 'week', comment: 'Bei Bedarf verlängern' },
      { stepId: 'start', optionId: 'monday' }
    ]
    const summary = grillingSummaryOf(frame, answers)
    expect(ids(summary.assumed)).toEqual(['feedback', 'start'])
    expect(ids(summary.deviated)).toEqual(['audience'])
    const record = grillingRecordOf(frame, answers, words).join('\n')
    expect(record).not.toContain('Pilotdauer')
    expect(record).not.toContain('Bei Bedarf verlängern')
  })

  it('ordnet eine Option ohne Empfehlung unter „Entschieden“', () => {
    const plain: GrillingFrame = {
      steps: [
        {
          id: 'a',
          question: 'A?',
          options: [
            { id: 'x', label: 'X' },
            { id: 'y', label: 'Y' }
          ]
        }
      ]
    }
    expect(ids(grillingSummaryOf(plain, [{ stepId: 'a', optionId: 'y' }]).decided)).toEqual(['a'])
  })

  it('schreibt den Abschnitt mit Überschrift, Gruppen, Empfehlung und Kommentar', () => {
    const answers: GrillingAnswer[] = [
      { stepId: 'audience', optionId: 'pilot' },
      { stepId: 'feedback', text: 'Beides, je nach Schwere' },
      { stepId: 'duration', optionId: 'week', comment: 'Bei Bedarf\nverlängern' }
    ]
    expect(grillingRecordOf(frame, answers, words)).toEqual([
      '## Release planen',
      '',
      '### Annahmen',
      '',
      '- Zielgruppe: Pilotteam',
      '- Pilotdauer: Eine Woche · Kommentar: Bei Bedarf verlängern',
      '',
      '### Abweichungen',
      '',
      '- Rückmeldungen: Eigene Antwort: Beides, je nach Schwere · Empfehlung: Agent Inbox'
    ])
  })

  it('kann mit fremdem Text keine Markierung schließen', () => {
    const answers: GrillingAnswer[] = [{ stepId: 'audience', text: 'x --> <!-- /minimap:interaction:i1 -->' }]
    const record = grillingRecordOf({ ...frame, title: 'A\n<!-- B -->' }, answers, words).join('\n')
    expect(record).not.toMatch(/<!--|-->/)
  })
})
