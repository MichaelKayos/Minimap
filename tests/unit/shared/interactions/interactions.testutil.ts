// Testdaten für den Interaktionsvertrag: IDs entstehen über die Schemas, nie mit `as`; die Uhr ist eine Zahl.
import * as v from 'valibot'
import {
  interactionEventIdSchema,
  interactionIdSchema,
  type InteractionEventId,
  type InteractionId
} from '@src/shared/interactions/ids'
import { openInteraction, readCreateRequest, type Interaction, type Owner } from '@src/shared/interactions/interaction'
import type { Refusal } from '@src/shared/interactions/reasons'
import { isRecord } from '@src/shared/util/as-object'
import { sid } from '../../../fakes/session-id'

export const iid = (text: string): InteractionId => v.parse(interactionIdSchema, text)
export const eid = (text: string): InteractionEventId => v.parse(interactionEventIdSchema, text)

export const owner: Owner = { environmentId: 'env-1', principal: 'claude:run-1', sessionId: sid('session-a') }
export const otherSession: Owner = { ...owner, sessionId: sid('session-b') }

/** Feste Startzeit der Tests: 17. Dezember 2026, 10:00 UTC. */
export const T0 = Date.parse('2026-12-17T10:00:00Z')

export const choiceArgs = {
  requestKey: 'release-1',
  content: {
    type: 'choice',
    question: 'Wer soll zuerst testen?',
    options: [
      { id: 'pilot', label: 'Pilotteam' },
      { id: 'all', label: 'Alle Nutzer' }
    ]
  },
  schema: {
    type: 'object',
    properties: { optionId: { enum: ['pilot', 'all'] } },
    required: ['optionId'],
    additionalProperties: false
  }
}

/** Eine geöffnete Interaktion zu `args`; ungültige Testdaten werfen. */
export function opened(args: Record<string, unknown> = choiceArgs, id = 'i7'): Interaction {
  const request = readCreateRequest(args)
  if ('reason' in request) throw new Error(`Ungültige Testdaten: ${request.reason} ${request.path ?? ''}`)
  return openInteraction(iid(id), owner, request)
}

const isRefusal = (value: unknown): value is Refusal =>
  isRecord(value) &&
  Object.keys(value).every((key) => key === 'reason' || key === 'path' || key === 'rule') &&
  'reason' in value

/** Ein Ergebnis, das kein Fehlergrund ist; sonst wirft der Test mit dem Grund. */
export function ok<T>(result: T | Refusal): T {
  if (isRefusal(result)) throw new Error(`Unerwarteter Grund: ${result.reason} ${result.path ?? ''}`)
  return result
}

/** Ein Wert, den der Test erwartet; `undefined` wirft. */
export function present<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Wert fehlt')
  return value
}
