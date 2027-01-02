/**
 * Ereignisse der Arbeitsstände (remote-control/239): Ursprung ist der Dienst der Arbeitsstände selbst
 * (`main/work-contexts/changes.ts`), gleich, ob das Fenster, ein Agent oder ein Import schrieb. Titel und Inhalte stehen
 * nie darin.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../../brands'
import { coreEvent, environment, inGroup } from './define'

/** Die Kennung eines Arbeitsstands. */
export const workContextId = v.pipe(v.string(), v.uuid(), v.brand('WorkContextId'))

const CONTEXT = '7d0f3c52-9a41-4b6e-8c1d-52e6f0a9b314'

export const contextContentEvents = inGroup('sessions', [
  /** `sessionId`: die Session, deren Agent schrieb; ohne sie war es der Nutzer. */
  coreEvent(
    'work-context.changed',
    'The content of a work context changed; with a session, its agent wrote it.',
    { environment, context: workContextId, sessionId: v.optional(sessionIdSchema) },
    { environment: '/projects/demo', context: CONTEXT, sessionId: '5f0c8e2a-3b1d-4c7e-9a64-2d8f1b7e0c93' }
  ),
  coreEvent(
    'work-context.access-revoked',
    'The user withdrew a grant on a work context or made one of its sections private.',
    { environment, context: workContextId },
    { environment: '/projects/demo', context: CONTEXT }
  )
])
