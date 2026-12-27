import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import {
  createProblem,
  createTicketRequest,
  missingFields,
  startedTyping,
  submitLabelKind,
  ticketResultPath,
  ticketStart,
  type TicketFields
} from '@src/renderer/src/workflow/new-ticket-form'

const fields = (more: Partial<TicketFields> = {}): TicketFields => ({
  title: '',
  type: 'task',
  description: '',
  actual: '',
  expected: '',
  steps: '',
  ...more
})

describe('missingFields', () => {
  it('verlangt beim Ticket nur den Titel', () => {
    expect(missingFields(fields(), false)).toEqual(['title'])
    expect(missingFields(fields({ title: ' ' }), false)).toEqual(['title'])
    expect(missingFields(fields({ title: 'A' }), false)).toEqual([])
  })

  it('verlangt beim Bug dazu „Was passiert“, in dieser Folge', () => {
    expect(missingFields(fields(), true)).toEqual(['title', 'actual'])
    expect(missingFields(fields({ title: 'Absturz' }), true)).toEqual(['actual'])
    expect(missingFields(fields({ title: 'Absturz', actual: ' \n' }), true)).toEqual(['actual'])
    expect(missingFields(fields({ title: 'Absturz', actual: 'Stürzt ab' }), true)).toEqual([])
  })

  it('ignoriert „Was passiert“ beim Ticket', () => {
    expect(missingFields(fields({ title: 'A' }), false)).toEqual([])
  })
})

describe('startedTyping', () => {
  it('ist ohne Eingabe nein, auch bei Leerzeichen', () => {
    expect(startedTyping(fields())).toBe(false)
    expect(startedTyping(fields({ title: ' ', description: '\n' }))).toBe(false)
  })

  it('zählt jedes Textfeld', () => {
    for (const field of ['title', 'description', 'actual', 'expected', 'steps'] as const)
      expect(startedTyping(fields({ [field]: 'x' }))).toBe(true)
  })

  it('zählt den Typ nicht', () => {
    expect(startedTyping(fields({ type: 'research' }))).toBe(false)
  })
})

describe('ticketResultPath', () => {
  it('nimmt die nächste Nummer und den Ordnernamen des Titels', () => {
    expect(ticketResultPath('.scratch/alpha', ['01', '03', '02'], 'Vier')).toBe('.scratch/alpha/issues/04-vier.md')
    expect(ticketResultPath('.scratch/alpha', [], 'Zwei Wörter')).toBe('.scratch/alpha/issues/01-zwei-woerter.md')
  })

  it('nennt ohne Titel „ticket“ und ohne Feature nur den Rest', () => {
    expect(ticketResultPath('.scratch/alpha', ['01'], '')).toBe('.scratch/alpha/issues/02-ticket.md')
    expect(ticketResultPath('.scratch/alpha', ['01'], '???')).toBe('.scratch/alpha/issues/02-ticket.md')
    expect(ticketResultPath(undefined, [], 'A')).toBe('/issues/01-a.md')
  })
})

describe('submitLabelKind', () => {
  it('geht vom Schreiben über die Vorlage zu „Anlegen“', () => {
    expect(submitLabelKind(true, true, true)).toBe('busy')
    expect(submitLabelKind(false, true, true)).toBe('template')
    expect(submitLabelKind(false, true, false)).toBe('create')
    expect(submitLabelKind(false, false, true)).toBe('create')
  })
})

describe('createTicketRequest', () => {
  it('baut die Anfrage für ein Ticket mit gekürztem Titel und gewähltem Typ', () => {
    expect(
      createTicketRequest('alpha', fields({ title: ' Vier ', type: 'research', description: 'Text' }), false, [])
    ).toEqual({
      feature: 'alpha',
      title: 'Vier',
      type: 'research',
      description: 'Text'
    })
  })

  it('baut die Anfrage für einen Bug: Typ bug, „Was passiert“ als Beschreibung', () => {
    expect(
      createTicketRequest(
        'alpha',
        fields({ title: 'Absturz', actual: 'Stürzt ab', expected: 'Läuft', steps: '1. x', description: 'verworfen' }),
        true,
        []
      )
    ).toEqual({
      feature: 'alpha',
      title: 'Absturz',
      type: 'bug',
      description: 'Stürzt ab',
      bug: { actual: 'Stürzt ab', expected: 'Läuft', steps: '1. x' }
    })
  })

  it('hängt Bilder nur an einen Bug', () => {
    const data = new Uint8Array([1, 2])
    const images = [{ type: 'image/png' as const, data }]
    expect(createTicketRequest('alpha', fields({ title: 'A', actual: 'B' }), true, images)).toMatchObject({
      images: [{ type: 'image/png', data }]
    })
    expect(createTicketRequest('alpha', fields({ title: 'A' }), false, images)).not.toHaveProperty('images')
  })
})

describe('Neues Ticket: Angaben an den Hauptprozess', () => {
  const filled = fields({
    title: '  Titel  ',
    description: 'Text',
    actual: 'Kaputt',
    expected: 'Heil',
    steps: '1. Klick'
  })
  const image = (n: number) => ({ type: 'image/png' as const, data: new Uint8Array([n]) })

  it('schickt Titel ohne Leerraum, Typ und Beschreibung, ohne Bug-Felder', () => {
    expect(createTicketRequest('board', filled, false, [])).toEqual({
      feature: 'board',
      title: 'Titel',
      type: 'task',
      description: 'Text'
    })
  })

  it('schickt einen Bug mit „Was passiert“ als Beschreibung und seinen Abschnitten', () => {
    expect(createTicketRequest('board', filled, true, [])).toEqual({
      feature: 'board',
      title: 'Titel',
      type: 'bug',
      description: 'Kaputt',
      bug: { actual: 'Kaputt', expected: 'Heil', steps: '1. Klick' }
    })
  })

  it('hängt Bilder nur an einen Bug und nur, wenn es welche gibt', () => {
    expect(createTicketRequest('board', filled, true, [image(1), image(2)])).toMatchObject({
      images: [image(1), image(2)]
    })
    expect(createTicketRequest('board', filled, true, [])).not.toHaveProperty('images')
    expect(createTicketRequest('board', filled, false, [image(1)])).not.toHaveProperty('images')
  })
})

describe('Neues Ticket: Meldung, wenn es nicht entsteht', () => {
  const workflow = messagesFor('de').workflow

  it('nennt den Fehler beim Schreiben', () => {
    expect(createProblem({ kind: 'failed', reason: 'denied', entry: 'a/issues', created: [] }, workflow)).toBe(
      workflow.ticket.writeFailed('a/issues: Dafür fehlen die Rechte.')
    )
  })

  it('nennt eingestelltes Feature, ungültiges Bild und Basisordner', () => {
    expect(createProblem({ kind: 'invalid', reason: 'sunset' }, workflow)).toBe(workflow.sunset.newTicket)
    expect(createProblem({ kind: 'invalid', reason: 'image' }, workflow)).toBe(workflow.images.invalid)
    expect(createProblem({ kind: 'invalid', reason: 'root' }, workflow)).toBe(workflow.newFeature.invalidRoot)
  })

  it('sagt sonst, dass aus dem Titel kein Dateiname entsteht', () => {
    expect(createProblem({ kind: 'invalid', reason: 'name' }, workflow)).toBe(workflow.newTicket.invalidTitle)
    expect(createProblem({ kind: 'invalid', reason: 'reserved' }, workflow)).toBe(workflow.newTicket.invalidTitle)
    expect(createProblem({ kind: 'exists', path: 'x' }, workflow)).toBe(workflow.newTicket.invalidTitle)
  })
})

describe('ticketStart (infrastructure/27)', () => {
  it('startet mit Haken eine Session aus dem Dialog mit der Vorlage, ohne Haken nichts', () => {
    expect(ticketStart(true, 'new-bug', { id: 'fix' })).toEqual({ entry: 'new-bug', choice: { id: 'fix' } })
    expect(ticketStart(false, 'new-bug', { id: 'fix' })).toBeUndefined()
  })
})
