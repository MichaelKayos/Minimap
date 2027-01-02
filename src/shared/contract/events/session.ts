/**
 * Ereignisse der Sessions (erweiterungen/14, session-ereignisse/01): Ursprung ist die eine Quelle
 * `main/sessions/session-events.ts`. Sie führt die Abfrage des Status (`activity.ts`, `kind: 'cli'`) und die
 * nativen Sessions (`kind: 'native'`) zusammen. `session.run-finished` kommt vorerst nur von nativen Sessions.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../../brands'
import { providerId } from '../../sessions/native-values'
import { coreEvent, environment, forCallers, inGroup } from './define'

/** Die Status einer laufenden Session; das Ende meldet `session.ended`. */
export const LIVE_STATUSES = ['needs-you', 'free', 'running'] as const

/** Wie ein Lauf einer nativen Session ausging (`lastRun.result.kind`), ohne Grund (session-ereignisse/03). */
const RUN_RESULTS = ['completed', 'interrupted', 'failed', 'unknown'] as const

/** Woher die Session kommt: aus `claude agents` (`cli`) oder aus dem Register der nativen Sessions (`native`). */
const SESSION_KINDS = ['cli', 'native'] as const

/** Was jedes `session.*` trägt: die Art der Session und, wo bekannt, ihren Anbieter (CLI immer `claude`). */
const origin = {
  sessionId: sessionIdSchema,
  kind: v.picklist(SESSION_KINDS),
  provider: v.optional(providerId)
}

export const sessionEvents = inGroup(
  'sessions',
  forCallers([
    coreEvent(
      'session.status-changed',
      'A session has a different status.',
      {
        ...origin,
        status: v.picklist(LIVE_STATUSES),
        environment: v.optional(environment),
        parent: v.optional(sessionIdSchema)
      },
      {
        sessionId: '5f0c8e2a-3b1d-4c7e-9a64-2d8f1b7e0c93',
        kind: 'native',
        provider: 'claude',
        status: 'needs-you',
        environment: '/projects/demo'
      }
    ),
    coreEvent(
      'session.run-finished',
      'A run of a session finished.',
      { ...origin, environment: v.optional(environment), result: v.picklist(RUN_RESULTS) },
      {
        sessionId: '5f0c8e2a-3b1d-4c7e-9a64-2d8f1b7e0c93',
        kind: 'native',
        provider: 'claude',
        environment: '/projects/demo',
        result: 'completed'
      }
    ),
    coreEvent('session.ended', 'A session no longer runs.', origin, {
      sessionId: '5f0c8e2a-3b1d-4c7e-9a64-2d8f1b7e0c93',
      kind: 'cli',
      provider: 'claude'
    })
  ])
)
