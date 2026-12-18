/**
 * Ereignisse des Boards (erweiterungen/14, 20): Ursprung sind die Stände, die der Wächter des Boards liest
 * (`main/workflow/ticket-events.ts`), gleich, wer die Datei schrieb.
 */
import * as v from 'valibot'
import { COLUMN_ID } from '../../workflow/config'
import { entry } from '../values'
import { coreEvent, environment } from './define'

/** Eine Spalte des Boards nach ihrer ID aus der Konfiguration. */
export const columnId = v.pipe(v.string(), v.regex(COLUMN_ID), v.brand('ColumnId'))

export const ticketEvents = [
  coreEvent('ticket.created', 'A ticket file appeared on the board, written by the app or by anyone else.', {
    environment,
    ticket: entry
  }),
  coreEvent('ticket.moved', 'A ticket changed and now stands in a different board column.', {
    environment,
    ticket: entry,
    from: columnId,
    to: columnId
  }),
  coreEvent('ticket.changed', 'A ticket file changed and the ticket stays in its column.', {
    environment,
    ticket: entry
  })
] as const
