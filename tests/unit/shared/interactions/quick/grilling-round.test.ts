// Ticket 15: Fragerunde auf einem lokalen Entwurf. Geführte Ansicht und Übersicht teilen ihn; Zweigwechsel,
// Überspringen, Kommentar, Sammelwahl und Restlänge mit den Beispieldaten des Clickdummys, ohne MCP-Client.
import quick from '@fixtures/agent-driven-interactions/quick/grilling.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  applyGrillingOp,
  EMPTY_ROUND,
  entryOf,
  replacedByRecommended,
  roundOf,
  type GrillingDraft,
  type GrillingOp
} from '@src/shared/interactions/quick/grilling-round'
import { grillingFrameSchema } from '@src/shared/interactions/quick/grilling-steps'

const frame = v.parse(grillingFrameSchema, quick.example.content)

/** Spielt lokale Schritte nacheinander; ein unpassender Schritt bricht den Test. */
function play(...ops: GrillingOp[]): GrillingDraft {
  return ops.reduce<GrillingDraft>((draft, op) => {
    const next = applyGrillingOp(frame, draft, op)
    if (!next) throw new Error(`Schritt passt nicht: ${JSON.stringify(op)}`)
    return next
  }, EMPTY_ROUND)
}

/** Der Release-Ablauf des Clickdummys bis zur Übersicht: Pilotteam, Rückmeldung überspringen, Dauer kommentieren. */
const releaseFlow: GrillingOp[] = [
  { op: 'choose', stepId: 'audience', optionId: 'pilot' },
  { op: 'next', stepId: 'audience' },
  { op: 'skip', stepId: 'feedback' },
  { op: 'choose', stepId: 'duration', optionId: 'week' },
  { op: 'comment', stepId: 'duration', text: 'Bei Bedarf verlängern' },
  { op: 'next', stepId: 'duration' }
]

describe('Fragerunde: geführte Ansicht', () => {
  it('beginnt mit der ersten Frage und zeigt nur entscheidbare Fragen', () => {
    const round = roundOf(frame, EMPTY_ROUND)
    expect(round.current).toEqual(['audience'])
    expect(round.active).toEqual(['audience', 'feedback'])
    expect(round.states).toEqual({ audience: 'open', feedback: 'open' })
  })

  it('Wählen ist ein Entwurf, erst Weiter bestätigt und geht zur nächsten aktiven Frage', () => {
    const chosen = play({ op: 'choose', stepId: 'audience', optionId: 'pilot' })
    expect(roundOf(frame, chosen).states['audience']).toBe('draft')
    expect(roundOf(frame, chosen).active).toEqual(['audience', 'feedback', 'duration'])
    const next = play({ op: 'choose', stepId: 'audience', optionId: 'pilot' }, { op: 'next', stepId: 'audience' })
    expect(roundOf(frame, next)).toMatchObject({ current: ['feedback'], confirmed: ['audience'] })
  })

  it('Weiter ohne Antwort auf eine Pflichtfrage passt nicht', () => {
    expect(applyGrillingOp(frame, EMPTY_ROUND, { op: 'next', stepId: 'audience' })).toBeUndefined()
  })

  it('Überspringen lässt die Frage offen und sperrt den Abschluss', () => {
    const draft = play(...releaseFlow)
    const round = roundOf(frame, draft)
    expect(round.current).toBeUndefined()
    expect(round.states['feedback']).toBe('skipped')
    expect(round.open).toEqual(['feedback'])
    expect(round.confirmed).toEqual(['audience', 'duration'])
    expect(round.complete).toBe(false)
  })

  it('Zurück zeigt eine frühere Frage mit ihrer Antwort', () => {
    const draft = play(...releaseFlow, { op: 'show', stepId: 'audience' })
    expect(roundOf(frame, draft).current).toEqual(['audience'])
    expect(entryOf(draft, 'audience')).toEqual({ option: 'pilot' })
  })

  it('eine inaktive oder fremde Frage und eine fremde Option passen nicht', () => {
    expect(applyGrillingOp(frame, EMPTY_ROUND, { op: 'show', stepId: 'duration' })).toBeUndefined()
    expect(applyGrillingOp(frame, EMPTY_ROUND, { op: 'show', stepId: 'other' })).toBeUndefined()
    expect(
      applyGrillingOp(frame, EMPTY_ROUND, { op: 'choose', stepId: 'audience', optionId: 'nobody' })
    ).toBeUndefined()
  })

  it('eine eigene Antwort ist Text zur Klärung, keine Auswahl, und schaltet keinen Zweig frei', () => {
    const draft = play({ op: 'own', stepId: 'audience', text: 'Erst die Admins' }, { op: 'next', stepId: 'audience' })
    const round = roundOf(frame, draft)
    expect(round.active).toEqual(['audience', 'feedback'])
    expect(round.answers).toEqual([{ stepId: 'audience', text: 'Erst die Admins' }])
  })

  it('der Kommentar übersteht einen Wechsel der Antwort und ein leerer Text löscht ihn', () => {
    const draft = play(
      { op: 'comment', stepId: 'audience', text: 'Mit Support klären' },
      { op: 'choose', stepId: 'audience', optionId: 'all' }
    )
    expect(entryOf(draft, 'audience')).toEqual({ option: 'all', comment: 'Mit Support klären' })
    const cleared = applyGrillingOp(frame, draft, { op: 'comment', stepId: 'audience', text: ' ' })
    expect(cleared && entryOf(cleared, 'audience')).toEqual({ option: 'all' })
  })
})

describe('Fragerunde: Zweigwechsel (Prüfbeispiel aus fuehrung.md)', () => {
  const switched = () =>
    play(
      ...releaseFlow,
      { op: 'choose', stepId: 'feedback', optionId: 'inbox' },
      { op: 'next', stepId: 'feedback' },
      { op: 'choose', stepId: 'audience', optionId: 'all' }
    )

  it('Pilotteam → Alle Nutzer entfernt Pilotdauer und Kommentar aus Vorschau, Pflichtprüfung und Versand', () => {
    const round = roundOf(frame, switched())
    expect(round.active).toEqual(['audience', 'feedback', 'start'])
    expect(round.states).not.toHaveProperty('duration')
    expect(round.open).toEqual(['audience', 'start'])
    const confirmed = applyGrillingOp(frame, switched(), { op: 'next', stepId: 'audience' })
    const sent = confirmed && roundOf(frame, confirmed).answers
    expect(JSON.stringify(sent)).not.toContain('duration')
    expect(JSON.stringify(sent)).not.toContain('verlängern')
  })

  it('der Entwurf der Pilotdauer bleibt gespeichert', () => {
    expect(entryOf(switched(), 'duration')).toEqual({ option: 'week', comment: 'Bei Bedarf verlängern' })
  })

  it('Zurückwechseln stellt Dauer und Kommentar zur erneuten Bestätigung bereit', () => {
    const back = applyGrillingOp(frame, switched(), { op: 'choose', stepId: 'audience', optionId: 'pilot' })
    if (!back) throw new Error('Rückwechsel passt nicht')
    const round = roundOf(frame, back)
    expect(round.states['duration']).toBe('stale')
    expect(round.stale).toEqual({ duration: 'reactivated' })
    expect(entryOf(back, 'duration')).toEqual({ option: 'week', comment: 'Bei Bedarf verlängern' })
    expect(round.answers.map((answer) => answer.stepId)).not.toContain('duration')
    expect(round.complete).toBe(false)
  })

  it('nach der erneuten Bestätigung geht die Dauer mit ihrem Kommentar mit', () => {
    const back = applyGrillingOp(frame, switched(), { op: 'choose', stepId: 'audience', optionId: 'pilot' })
    const again =
      back &&
      [
        { op: 'next', stepId: 'audience' },
        { op: 'next', stepId: 'duration' }
      ].reduce<GrillingDraft | undefined>((draft, op) => draft && applyGrillingOp(frame, draft, op as GrillingOp), back)
    const round = again && roundOf(frame, again)
    expect(round?.complete).toBe(true)
    expect(round?.answers).toEqual([
      { stepId: 'audience', optionId: 'pilot' },
      { stepId: 'feedback', optionId: 'inbox' },
      { stepId: 'duration', optionId: 'week', comment: 'Bei Bedarf verlängern' }
    ])
  })
})

describe('Fragerunde: Übersicht und Sammelwahl', () => {
  it('trennt offene und bestätigte Fragen auf demselben Entwurf wie die geführte Ansicht', () => {
    const draft = play(...releaseFlow, { op: 'overview' })
    const round = roundOf(frame, draft)
    expect(round.current).toBeUndefined()
    expect({ open: round.open, confirmed: round.confirmed }).toEqual({
      open: ['feedback'],
      confirmed: ['audience', 'duration']
    })
    const edited = applyGrillingOp(frame, draft, { op: 'show', stepId: 'feedback' })
    expect(edited && roundOf(frame, edited).current).toEqual(['feedback'])
  })

  it('übernimmt nur die Empfehlungen der sichtbaren Fragen und bestätigt sie', () => {
    const round = roundOf(frame, play({ op: 'recommended' }))
    expect(round.answers).toEqual([
      { stepId: 'audience', optionId: 'pilot' },
      { stepId: 'feedback', optionId: 'inbox' }
    ])
    expect(round.states['duration']).toBe('open')
    expect(round.complete).toBe(false)
  })

  it('warnt vor dem Überschreiben abweichender Antworten, nicht vor gleichen', () => {
    expect(replacedByRecommended(frame, EMPTY_ROUND)).toEqual([])
    expect(replacedByRecommended(frame, play({ op: 'choose', stepId: 'audience', optionId: 'pilot' }))).toEqual([])
    const own = play({ op: 'own', stepId: 'feedback', text: 'Telefon' })
    expect(replacedByRecommended(frame, play({ op: 'choose', stepId: 'audience', optionId: 'all' }))).toEqual([
      'audience'
    ])
    expect(replacedByRecommended(frame, own)).toEqual(['feedback'])
  })

  it('lässt Kommentare stehen und eine veraltete Antwort zur Prüfung offen', () => {
    const back = play(
      ...releaseFlow,
      { op: 'choose', stepId: 'audience', optionId: 'all' },
      { op: 'choose', stepId: 'audience', optionId: 'pilot' },
      { op: 'recommended' }
    )
    const round = roundOf(frame, back)
    expect(round.states['duration']).toBe('stale')
    expect(entryOf(back, 'duration').comment).toBe('Bei Bedarf verlängern')
    expect(replacedByRecommended(frame, back)).not.toContain('duration')
  })
})

describe('Fragerunde: Fortschritt', () => {
  it('nennt keine Gesamtzahl, solange eine offene Antwort weitere Fragen freischalten kann', () => {
    expect(roundOf(frame, EMPTY_ROUND).progress).toEqual({ done: 0 })
    const chosen = play({ op: 'choose', stepId: 'audience', optionId: 'pilot' })
    expect(roundOf(frame, chosen).progress).toEqual({ done: 0 })
  })

  it('nennt die Gesamtzahl, sobald der Pfad feststeht', () => {
    const draft = play({ op: 'choose', stepId: 'audience', optionId: 'pilot' }, { op: 'next', stepId: 'audience' })
    expect(roundOf(frame, draft).progress).toEqual({ done: 1, total: 3 })
  })
})

describe('Fragerunde: Gruppen', () => {
  const grouped = v.parse(grillingFrameSchema, {
    steps: [
      {
        id: 'date',
        group: 'when',
        question: 'Tag?',
        options: [
          { id: 'mo', label: 'Mo' },
          { id: 'fr', label: 'Fr' }
        ]
      },
      {
        id: 'time',
        group: 'when',
        question: 'Zeit?',
        optional: true,
        options: [
          { id: 'am', label: 'Vormittag' },
          { id: 'pm', label: 'Nachmittag' }
        ]
      },
      {
        id: 'who',
        question: 'Wer?',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ]
      }
    ]
  })

  it('zeigt eng gekoppelte Schritte zusammen und bestätigt sie gemeinsam', () => {
    expect(roundOf(grouped, EMPTY_ROUND).units).toEqual([['date', 'time'], ['who']])
    const chosen = applyGrillingOp(grouped, EMPTY_ROUND, { op: 'choose', stepId: 'date', optionId: 'mo' })
    const next = chosen && applyGrillingOp(grouped, chosen, { op: 'next', stepId: 'time' })
    expect(next && roundOf(grouped, next)).toMatchObject({ current: ['who'], confirmed: ['date'] })
  })
})
