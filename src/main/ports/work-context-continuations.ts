/**
 * Port „Arbeitsstände“, Teil Fortsetzungen (M15, Ticket 70; D22, D36, D37, ADR 0029, ADR 0031): die
 * Bindung eines bestätigten Übergabetexts (eine Ableitung des Nutzers, 64) an genau einen neuen Chat.
 * Die Übermittlung läuft in zwei Schritten wie beim Grundkontext (58): `reserveContinuation` prüft in
 * einer Transaktion Zustand, Bindung, Prüfsumme, Identität, Freigabe und die Ableitung mit den
 * heutigen Rechten des Empfängers, erteilt bei Bedarf die Sessionfreigabe und merkt die Verwendung
 * vor; `settleContinuation` hält das Ergebnis fest. Eine Ablehnung bleibt an der Bindung stehen, bis
 * der Nutzer neu prüft. Ein Widerruf wird nie überschrieben.
 */
import * as v from 'valibot'
import { recipientSchema, type AgentRecipient } from '../../shared/work-contexts/access'
import {
  continuationBindingSchema,
  continuationSchema,
  type Continuation,
  type ContinuationBinding
} from '../../shared/work-contexts/continuations'
import { idSchema } from '../../shared/work-contexts/model'
import type { StoreReply } from './work-context-store'

const key = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

/** Was die Prüfung vor dem Versand erwartet: genau dieser Auftrag dieses Empfängers. */
interface ContinuationReservation {
  session: string
  recipient: AgentRecipient
  commandId: string
}

/** `repeat`: derselbe Auftrag wurde schon geprüft; `none`: der Chat hat keine bereite Übergabe. */
type ContinuationReserved =
  | { kind: 'repeat' }
  | { kind: 'none' }
  | { kind: 'ready'; text: string; contextId: string; derivationId: string }

/** Wie der Anbieter antwortete; `refused` gibt die Vormerkung frei, die Bindung bleibt bereit. */
type Outcome = 'sent' | 'unclear' | 'refused'

export type ContinuationRequest =
  | { op: 'continuations'; projectId: string }
  | { op: 'bind-continuation'; projectId: string; id: string; binding: ContinuationBinding; at: number }
  | { op: 'drop-continuation'; projectId: string; session: string }
  | {
      op: 'reserve-continuation'
      projectId: string
      reservation: ContinuationReservation
      at: number
    }
  | {
      op: 'settle-continuation'
      projectId: string
      session: string
      commandId: string
      outcome: Outcome
      at: number
    }

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextContinuationStore {
  /** Alle Bindungen des Projekts mit ihrem Text, auch verbrauchte. */
  continuations(projectId: string): Reply<Continuation[]>
  /** Bindet eine Ableitung dieses Stands an den neuen Chat; eine bereite Bindung wird ersetzt. */
  bindContinuation(projectId: string, id: string, binding: ContinuationBinding): Reply<true>
  /** Entfernt eine noch nicht verwendete Bindung; die Ableitung bleibt beim Stand. */
  dropContinuation(projectId: string, session: string): Reply<true>
  reserveContinuation(projectId: string, reservation: ContinuationReservation): Reply<ContinuationReserved>
  settleContinuation(projectId: string, session: string, commandId: string, outcome: Outcome): Reply<true>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => ContinuationRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>
type Call = <T>(request: ContinuationRequest, schema: v.GenericSchema<unknown, T>) => Reply<T>

const reservationSchema = v.object({
  session: key,
  recipient: v.pipe(
    recipientSchema,
    v.check((value) => value.kind === 'agent')
  ),
  commandId: key
})
const reservedSchema = v.variant('kind', [
  v.object({ kind: v.literal('repeat') }),
  v.object({ kind: v.literal('none') }),
  v.object({ kind: v.literal('ready'), text: v.string(), contextId: idSchema, derivationId: idSchema })
])
const outcomeSchema = v.picklist(['sent', 'unclear', 'refused'])
const invalid = Promise.resolve({ reason: 'invalid' as const })

/** Die Methoden dieses Teils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function continuationMethods(inContext: InContext, call: Call, now: () => number): WorkContextContinuationStore {
  return {
    continuations: (projectId) =>
      v.is(idSchema, projectId) ? call({ op: 'continuations', projectId }, v.array(continuationSchema)) : invalid,
    bindContinuation: (projectId, id, binding) =>
      inContext(
        projectId,
        id,
        [continuationBindingSchema, binding],
        (input) => ({ op: 'bind-continuation', projectId, id, binding: input, at: now() }),
        v.literal(true)
      ),
    dropContinuation: (projectId, session) =>
      v.is(idSchema, projectId) && v.is(key, session)
        ? call({ op: 'drop-continuation', projectId, session }, v.literal(true))
        : invalid,
    reserveContinuation: async (projectId, reservation) => {
      if (!v.is(idSchema, projectId) || !v.is(reservationSchema, reservation)) return invalid
      return call({ op: 'reserve-continuation', projectId, reservation, at: now() }, reservedSchema)
    },
    settleContinuation: (projectId, session, commandId, outcome) =>
      v.is(idSchema, projectId) && v.is(key, session) && v.is(key, commandId) && v.is(outcomeSchema, outcome)
        ? call({ op: 'settle-continuation', projectId, session, commandId, outcome, at: now() }, v.literal(true))
        : invalid
  }
}
