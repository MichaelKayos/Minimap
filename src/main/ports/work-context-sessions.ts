/**
 * Port „Arbeitsstände“, Teil Sessions (M15, Ticket 58; D12, D22, D54, ADR 0029): Beziehungen von
 * Sessions zu Ständen und die Verwendungen ihres Grundkontexts. Außerhalb der Revisionen. Die
 * Übermittlung läuft in zwei Schritten: `reserveContext` prüft in einer Transaktion Zustand, Fassung,
 * Prüfsumme, Identität und Freigabe, erteilt bei Bedarf die Sessionfreigabe (die Bestätigung durch
 * „Mit Kontext senden“), liest den Inhalt als dieser Agent und merkt die Verwendung als offen vor;
 * `settleContext` hält danach das Ergebnis des Anbieters fest. Ein Widerruf wird nie überschrieben.
 */
import * as v from 'valibot'
import { recipientSchema, type AgentRecipient } from '../../shared/work-contexts/access'
import type { BaseContext } from '../../shared/work-contexts/base-context'
import { idSchema, revisionSchema } from '../../shared/work-contexts/model'
import {
  attachedSchema,
  sessionLinksSchema,
  type Attached,
  type SessionLinks
} from '../../shared/work-contexts/session-links'
import type { StoreReply } from './work-context-store'

const key = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

/** Eine Session mit ihrer bestätigten Identität, wie der Dienst sie aus der nativen Bindung liest. */
interface LinkInput {
  session: string
  instance: string
  account: string
  attached?: Attached | undefined
  origin: boolean
}

/** Was die Prüfung vor dem Versand erwartet: die bestätigte Fassung für genau diesen Auftrag. */
interface Reservation {
  session: string
  recipient: AgentRecipient
  revision: number
  digest: string
  commandId: string
}

/** `repeat`: derselbe Auftrag wurde schon geprüft, nichts wird ein zweites Mal übergeben. */
type Reserved = { kind: 'repeat' } | { kind: 'ready'; title: string; revision: number; base: BaseContext }

/** Wie der Anbieter antwortete; `refused` gibt die Vormerkung frei, der Anhang bleibt. */
type Outcome = 'sent' | 'unclear' | 'refused'

export type SessionRequest =
  | { op: 'session-links'; projectId: string }
  | { op: 'attach-session'; projectId: string; id: string; link: LinkInput; at: number }
  | { op: 'detach-session'; projectId: string; session: string; at: number }
  | { op: 'reserve-context'; projectId: string; id: string; reservation: Reservation; at: number }
  | {
      op: 'settle-context'
      projectId: string
      id: string
      session: string
      commandId: string
      outcome: Outcome
      at: number
    }

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextSessionStore {
  /** Alle Beziehungen und Verwendungen des Projekts. */
  sessionLinks(projectId: string): Reply<SessionLinks>
  /** Macht den Stand zum einzigen Schreibziel der Session; andere Beziehungen werden früher zugeordnet. */
  attachSession(projectId: string, id: string, link: LinkInput): Reply<true>
  /** Entfernt Anhang und Schreibziel der Session; Startort und Verwendungen bleiben. */
  detachSession(projectId: string, session: string): Reply<true>
  reserveContext(projectId: string, id: string, reservation: Reservation): Reply<Reserved>
  settleContext(projectId: string, id: string, session: string, commandId: string, outcome: Outcome): Reply<true>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => SessionRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>
type Call = <T>(request: SessionRequest, schema: v.GenericSchema<unknown, T>) => Reply<T>

const linkInput = v.object({
  session: key,
  instance: key,
  account: key,
  attached: v.optional(attachedSchema),
  origin: v.boolean()
})
const reservation = v.object({
  session: key,
  recipient: v.pipe(
    recipientSchema,
    v.check((value) => value.kind === 'agent')
  ),
  revision: revisionSchema,
  digest: attachedSchema.entries.digest,
  commandId: key
})
const baseSchema = v.object({
  sections: v.array(
    v.object({ section: v.string(), kind: v.string(), name: v.optional(v.string()), entries: v.array(v.string()) })
  ),
  progress: v.object({ done: v.number(), open: v.number(), blockers: v.number(), tests: v.number() })
})
const reserved = v.variant('kind', [
  v.object({ kind: v.literal('repeat') }),
  v.object({ kind: v.literal('ready'), title: v.string(), revision: revisionSchema, base: baseSchema })
])
const settle = v.object({ session: key, commandId: key, outcome: v.picklist(['sent', 'unclear', 'refused']) })

/** Die Methoden dieses Teils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function sessionMethods(inContext: InContext, call: Call, now: () => number): WorkContextSessionStore {
  return {
    sessionLinks: (projectId) =>
      v.is(idSchema, projectId)
        ? call({ op: 'session-links', projectId }, sessionLinksSchema)
        : Promise.resolve({ reason: 'invalid' }),
    attachSession: (projectId, id, link) =>
      inContext(
        projectId,
        id,
        [linkInput, link],
        (input) => ({ op: 'attach-session', projectId, id, link: input, at: now() }),
        v.literal(true)
      ),
    detachSession: (projectId, session) =>
      v.is(idSchema, projectId) && v.is(key, session)
        ? call({ op: 'detach-session', projectId, session, at: now() }, v.literal(true))
        : Promise.resolve({ reason: 'invalid' }),
    reserveContext: async (projectId, id, input) => {
      const reply = await inContext(
        projectId,
        id,
        [reservation, input],
        (checked) => ({
          op: 'reserve-context',
          projectId,
          id,
          reservation: { ...checked, recipient: checked.recipient as AgentRecipient },
          at: now()
        }),
        reserved
      )
      return reply as StoreReply<Reserved>
    },
    settleContext: (projectId, id, session, commandId, outcome) =>
      inContext(
        projectId,
        id,
        [settle, { session, commandId, outcome }],
        (input) => ({ op: 'settle-context', projectId, id, ...input, at: now() }),
        v.literal(true)
      )
  }
}
