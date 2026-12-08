import { describe, expect, it } from 'vitest'
import { messagesFor } from '../../../../shared/i18n'
import { createProblem, newTicketInput, type NewTicketFields } from './new-ticket-form'

const fields = (patch: Partial<NewTicketFields<string>> = {}): NewTicketFields<string> => ({
  bug: false, feature: 'board', title: '  Titel  ', type: 'task', description: 'Text',
  actual: 'Kaputt', expected: 'Heil', steps: '1. Klick', images: [], ...patch
})

describe('Neues Ticket: Angaben an den Hauptprozess', () => {
  it('schickt Titel ohne Leerraum, Typ und Beschreibung, ohne Bug-Felder', () => {
    expect(newTicketInput(fields())).toEqual({ feature: 'board', title: 'Titel', type: 'task', description: 'Text' })
  })

  it('schickt einen Bug mit „Was passiert“ als Beschreibung und seinen Abschnitten', () => {
    expect(newTicketInput(fields({ bug: true, type: 'task' }))).toEqual({
      feature: 'board', title: 'Titel', type: 'bug', description: 'Kaputt',
      bug: { actual: 'Kaputt', expected: 'Heil', steps: '1. Klick' }
    })
  })

  it('hängt Bilder nur an einen Bug und nur, wenn es welche gibt', () => {
    expect(newTicketInput(fields({ bug: true, images: ['a', 'b'] }))).toMatchObject({ images: ['a', 'b'] })
    expect(newTicketInput(fields({ bug: true, images: [] }))).not.toHaveProperty('images')
    expect(newTicketInput(fields({ images: ['a'] }))).not.toHaveProperty('images')
  })
})

describe('Neues Ticket: Meldung, wenn es nicht entsteht', () => {
  const workflow = messagesFor('de').workflow

  it('nennt den Fehler beim Schreiben', () => {
    expect(createProblem({ kind: 'failed', message: 'EACCES', created: [] }, workflow)).toBe(workflow.ticket.writeFailed('EACCES'))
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
