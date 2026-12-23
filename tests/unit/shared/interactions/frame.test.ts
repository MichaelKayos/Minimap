// Ticket 04: Custom-Seite mit einer Auswahl und der App-Rahmen als reine Entscheidungen.
// Eine Auswahl bleibt lokal, Senden, Ablehnen und eigene Antwort ergeben unterscheidbare Ereignisse.
import { describe, expect, it } from 'vitest'
import {
  answerOf,
  optionOfProposal,
  readCustomPage,
  sentAnswerOf,
  type CustomPage
} from '@src/shared/interactions/custom-page'
import type { GuestProposal } from '@src/shared/interactions/guest-bridge'
import { acknowledge } from '@src/shared/interactions/delivery'
import { draftOfView, draftView, frameItemOf, shownInFrame, submissionOf } from '@src/shared/interactions/frame'
import { reviseInteraction, type Content } from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, ok, opened, T0 } from './interactions.testutil'

const content = {
  type: 'custom',
  package: 'fragen/navigation',
  question: {
    id: 'layout',
    text: 'Welche Navigation?',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
}
const args = { requestKey: 'custom-1', content, title: 'Navigation vergleichen' }
const page = (): CustomPage => ok(readCustomPage(content))

describe('Custom-Seite lesen', () => {
  it('liest Paket, Einstieg (Vorgabe index.html) und die eine Frage', () => {
    expect(page()).toMatchObject({ package: 'fragen/navigation', entry: 'index.html' })
    expect(opened(args)).toMatchObject({ level: 'custom', purpose: 'decision', mode: 'blocking' })
  })

  it.each([
    ['absoluter Pfad', { package: '/etc' }],
    ['Laufwerk', { package: 'C:/Windows' }],
    ['Elternordner', { package: 'a/../b' }],
    ['Punktordner', { package: '.git' }],
    ['Einstieg ohne HTML', { entry: 'app.js' }],
    ['Einstieg in Unterordner', { entry: 'a/index.html' }],
    ['eine Option', { question: { id: 'q', options: [{ id: 'a', label: 'A' }] } }],
    [
      'doppelte Option',
      {
        question: {
          id: 'q',
          options: [
            { id: 'a', label: 'A' },
            { id: 'a', label: 'B' }
          ]
        }
      }
    ]
  ])('weist %s ab', (_name, change) => {
    expect(readCustomPage({ ...content, ...change } as Content)).toMatchObject({ reason: 'invalid_input' })
  })

  it('nennt einen anderen Inhaltstyp nicht unterstützt', () => {
    expect(readCustomPage({ type: 'choice' })).toEqual({ reason: 'unsupported', path: '/content/type' })
  })
})

describe('Vorschlag des Gastes', () => {
  it('nimmt genau eine bekannte Option der Frage an', () => {
    expect(optionOfProposal(page(), { kind: 'selection', questionId: 'layout', optionIds: ['top'] })).toBe('top')
  })

  const ignored: [string, GuestProposal][] = [
    ['fremde Frage', { kind: 'selection', questionId: 'other', optionIds: ['top'] }],
    ['unbekannte Option', { kind: 'selection', questionId: 'layout', optionIds: ['left'] }],
    ['zwei Optionen', { kind: 'selection', questionId: 'layout', optionIds: ['top', 'side'] }],
    ['Anfrage', { kind: 'request', action: 'refine', data: {} }]
  ]
  it.each(ignored)('ignoriert %s', (_name, proposal) => {
    expect(optionOfProposal(page(), proposal)).toBeUndefined()
  })

  it('baut die Antwort am Nutzschema und lehnt eine unpassende ab', () => {
    const schema = {
      type: 'object',
      properties: { layout: { enum: ['side'] } },
      required: ['layout'],
      additionalProperties: false
    }
    const checked = opened({ ...args, schema })
    expect(answerOf(checked, 'side')).toEqual({ layout: 'side' })
    expect(answerOf(checked, 'top')).toBeUndefined()
  })
})

describe('Aktionen im Rahmen', () => {
  const send = (action: 'send' | 'decline' | 'own', eventId: string, text?: string, optionId?: string) => ({
    action,
    version: 1,
    eventId: eid(eventId),
    ...(text !== undefined && { text }),
    ...(optionId !== undefined && { optionId })
  })

  it('ergibt für Senden, Ablehnen und eigene Antwort drei unterscheidbare Ereignisse', () => {
    const kinds = [
      submissionOf(opened(args), send('send', 'e1', undefined, 'side'), 'side'),
      submissionOf(opened(args), send('decline', 'e2'), undefined),
      submissionOf(opened(args), send('own', 'e3', 'Lieber beides'), undefined)
    ].map((raw) => ok(submitResponse(opened(args), ok(raw).submission, T0)).event)
    expect(kinds.map((event) => event.kind)).toEqual(['answer', 'declined', 'custom_answer'])
    expect(kinds[0]?.payload).toEqual({ layout: 'side' })
    expect(kinds[2]?.payload).toEqual({ text: 'Lieber beides' })
  })

  it('sendet ohne lokale Auswahl nichts', () => {
    expect(submissionOf(opened(args), send('send', 'e1', undefined, 'side'), undefined)).toEqual({
      reason: 'conflict',
      path: '/optionId'
    })
  })

  it('sendet nur die Auswahl, die der Rahmen zeigte: ohne optionId invalid_input, eine andere conflict', () => {
    expect(submissionOf(opened(args), send('send', 'e1'), 'side')).toEqual({
      reason: 'invalid_input',
      path: '/optionId'
    })
    // Der Gast wechselt die Auswahl zwischen Anzeige und Klick: nicht die neue senden.
    expect(submissionOf(opened(args), send('send', 'e1', undefined, 'side'), 'top')).toEqual({
      reason: 'conflict',
      path: '/optionId'
    })
  })

  it('erkennt den zweiten Klick mit derselben eventId als Wiederholung, auch nach geänderter Auswahl', () => {
    const first = ok(
      submitResponse(
        opened(args),
        ok(submissionOf(opened(args), send('send', 'e1', undefined, 'side'), 'side')).submission,
        T0
      )
    )
    const raw = ok(submissionOf(first.interaction, send('send', 'e1', undefined, 'top'), 'top')).submission
    const again = ok(submitResponse(first.interaction, raw, T0))
    expect(again.repeated).toBe(true)
    expect(again.interaction.events).toHaveLength(1)
  })

  it('verlangt die gezeigte Fassung: eine Antwort zur alten Fassung ist conflict', () => {
    const revised = reviseInteraction(opened(args), { baseVersion: 1, content: content as Content }, T0)
    const raw = ok(submissionOf(ok(revised), send('send', 'e1', undefined, 'side'), 'side')).submission
    expect(submitResponse(ok(revised), raw, T0)).toEqual({ reason: 'conflict', path: '/version' })
  })
})

describe('Gesendete Antwort und Statuswort', () => {
  it('bleibt gespeichert bis zur Bestätigung und ist danach zugestellt', () => {
    const raw = ok(
      submissionOf(opened(args), { action: 'send', version: 1, eventId: eid('e1'), optionId: 'top' }, 'top')
    ).submission
    const answered = ok(submitResponse(opened(args), raw, T0)).interaction
    expect(sentAnswerOf(answered, 'layout')).toEqual({ kind: 'answer', optionId: 'top', delivery: 'stored' })
    const item = frameItemOf(answered)
    expect(item && shownInFrame(item)).toBe(true)
    const acked = ok(acknowledge(answered, 1))
    expect(sentAnswerOf(acked, 'layout')?.delivery).toBe('delivered')
    const done = frameItemOf(acked)
    expect(done && shownInFrame(done)).toBe(false)
  })

  it('zeigt eine offene Frage mit Entwurf, choice als Baustein und lässt eine andere Art aus', () => {
    expect(frameItemOf(opened(args), 'side')).toMatchObject({
      title: 'Navigation vergleichen',
      draft: 'side',
      state: 'pending',
      question: { id: 'layout' }
    })
    expect(frameItemOf(opened())).toMatchObject({ block: 'choice', question: { id: 'optionId' } })
    expect(frameItemOf({ ...opened(), content: { type: 'diagram' } })).toBeUndefined()
  })

  it('nennt Quiz und Bericht als Zweck, eine Entscheidung ohne (Ticket 07)', () => {
    expect(frameItemOf(opened(args))).not.toHaveProperty('purpose')
    expect(frameItemOf({ ...opened(args), purpose: 'quiz' })?.purpose).toBe('quiz')
    expect(frameItemOf({ ...opened(args), purpose: 'report' })?.purpose).toBe('report')
  })
})

describe('Lokaler Entwurf im Checkpoint (Ticket 11)', () => {
  const view = (answers: Record<string, unknown>) => ({
    branches: { active: { q: { answers, confirmed: false } }, inactive: {} }
  })

  it('liest einen gespeicherten Entwurf alter Form mit nur einer Option weiter', () => {
    expect(draftOfView(view({ option: 'pilot', version: 2 }), 'q')).toEqual({ version: 2, optionId: 'pilot' })
  })

  it('schreibt und liest Werte je Blatt; leer oder fremd ergibt keinen Entwurf', () => {
    const draft = { version: 1, values: { track: 'beta', platforms: ['win', 'mac'], share: 30 } }
    expect(draftOfView(draftView('q', draft), 'q')).toEqual(draft)
    expect(draftOfView(view({ version: 1 }), 'q')).toBeUndefined()
    expect(draftOfView(view({ values: { 'a/b': 1 }, version: 1 }), 'q')).toBeUndefined()
  })
})
