import { describe, expect, it } from 'vitest'
import { createTicketRequest, missingFields, startedTyping, submitLabelKind, ticketFailure, ticketResultPath, type TicketFields } from './new-ticket-form'

const fields = (more: Partial<TicketFields> = {}): TicketFields => ({ title: '', type: 'task', description: '', actual: '', expected: '', steps: '', ...more })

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
    for (const field of ['title', 'description', 'actual', 'expected', 'steps'] as const) expect(startedTyping(fields({ [field]: 'x' }))).toBe(true)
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
    expect(createTicketRequest('alpha', fields({ title: ' Vier ', type: 'research', description: 'Text' }), false, [])).toEqual({
      feature: 'alpha', title: 'Vier', type: 'research', description: 'Text'
    })
  })

  it('baut die Anfrage für einen Bug: Typ bug, „Was passiert“ als Beschreibung', () => {
    expect(createTicketRequest('alpha', fields({ title: 'Absturz', actual: 'Stürzt ab', expected: 'Läuft', steps: '1. x', description: 'verworfen' }), true, [])).toEqual({
      feature: 'alpha', title: 'Absturz', type: 'bug', description: 'Stürzt ab', bug: { actual: 'Stürzt ab', expected: 'Läuft', steps: '1. x' }
    })
  })

  it('hängt Bilder nur an einen Bug', () => {
    const data = new Uint8Array([1, 2])
    const images = [{ type: 'image/png' as const, data }]
    expect(createTicketRequest('alpha', fields({ title: 'A', actual: 'B' }), true, images)).toMatchObject({ images: [{ type: 'image/png', data }] })
    expect(createTicketRequest('alpha', fields({ title: 'A' }), false, images)).not.toHaveProperty('images')
  })
})

describe('ticketFailure', () => {
  it('ordnet jedes Ergebnis einer Meldung zu', () => {
    expect(ticketFailure({ kind: 'failed', message: 'kaputt', created: [] })).toEqual({ kind: 'writeFailed', message: 'kaputt' })
    expect(ticketFailure({ kind: 'invalid', reason: 'sunset' })).toEqual({ kind: 'sunset' })
    expect(ticketFailure({ kind: 'invalid', reason: 'image' })).toEqual({ kind: 'image' })
    expect(ticketFailure({ kind: 'invalid', reason: 'root' })).toEqual({ kind: 'root' })
    expect(ticketFailure({ kind: 'invalid', reason: 'name' })).toEqual({ kind: 'title' })
    expect(ticketFailure({ kind: 'invalid', reason: 'reserved' })).toEqual({ kind: 'title' })
    expect(ticketFailure({ kind: 'exists', path: 'x' })).toEqual({ kind: 'title' })
  })
})
