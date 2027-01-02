/**
 * Ereignisse des Boards (erweiterungen/14, 20): Ursprung sind die Stände, die der Wächter des Boards liest
 * (`main/workflow/ticket-events.ts`), gleich, wer die Datei schrieb.
 */
import * as v from 'valibot'
import { COLUMN_ID } from '../../workflow/config'
import { entry } from '../values'
import { coreEvent, environment, forCallers, inGroup } from './define'

/** Eine Spalte des Boards nach ihrer ID aus der Konfiguration. */
export const columnId = v.pipe(v.string(), v.regex(COLUMN_ID), v.brand('ColumnId'))

/** Feature und Epic nach ihrer Kennung. Eine, die mehr als ein Wort ist, fehlt: Sie stünde sonst als Text in Weckungen. */
const WORD = /^[^\s/\\"'`<>{}]+$/
export const featureId = v.pipe(v.string(), v.maxLength(100), v.regex(WORD), v.brand('FeatureId'))
export const epicId = v.pipe(v.string(), v.maxLength(100), v.regex(WORD), v.brand('EpicId'))
const place = { feature: v.optional(featureId), epic: v.optional(epicId) }

export const ticketEvents = inGroup(
  'work',
  forCallers([
    coreEvent(
      'ticket.created',
      'A ticket file appeared on the board, written by the app or by anyone else.',
      { environment, ticket: entry, ...place },
      { environment: '/projects/demo', ticket: '.scratch/board/issues/12-login.md', feature: 'board' }
    ),
    coreEvent(
      'ticket.moved',
      'A ticket changed and now stands in a different board column.',
      {
        environment,
        ticket: entry,
        from: columnId,
        to: columnId,
        ...place
      },
      {
        environment: '/projects/demo',
        ticket: '.scratch/board/issues/12-login.md',
        from: 'backlog',
        to: 'in-progress',
        feature: 'board'
      }
    ),
    /**
     * Das unabhängige Review eines Tickets hat einen neuen Stand (architecture/135, vorher der Kanal
     * `workflow.independent-review-changed`); ohne `ticket` das jedes Tickets der Umgebung, etwa nach dem Schalter.
     */
    coreEvent(
      'ticket.review-changed',
      'The independent review of a ticket has a new state; without a ticket, of every ticket in the environment.',
      { environment, ticket: v.optional(entry) },
      { environment: '/projects/demo', ticket: '.scratch/board/issues/12-login.md' }
    ),
    coreEvent(
      'ticket.changed',
      'A ticket file changed and the ticket stays in its column.',
      { environment, ticket: entry },
      { environment: '/projects/demo', ticket: '.scratch/board/issues/12-login.md' }
    ),
    /** Kein Ticket darin ist mehr offen, und eben war es noch eines (remote-control/239). */
    coreEvent(
      'feature.completed',
      'The last open ticket of a feature was closed, archived or rejected.',
      { environment, feature: featureId },
      { environment: '/projects/demo', feature: 'board' }
    ),
    coreEvent(
      'epic.completed',
      'The last open ticket in the features of an epic was closed, archived or rejected.',
      { environment, epic: epicId },
      { environment: '/projects/demo', epic: 'planning' }
    )
  ])
)
