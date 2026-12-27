/**
 * Port „Arbeitsstände“, Teil technische Ereignisse (M15, Ticket 62; D08, D32, ADR 0027). Ein Fakt
 * wird in einer Transaktion zugeordnet, nach der einen Regel (`routeFact`) behandelt und mit seinem
 * Schlüssel festgehalten; derselbe Schlüssel wirkt nie zweimal. Zugeordnet wird nach dem Lauf, in
 * dem der Fakt entstand (`noteRun` hält das Schreibziel zu Beginn des Laufs fest), sonst nach dem
 * heutigen Schreibziel der Session oder nach dem Stand, den der Nutzer nennt. Ohne Ziel bleibt er
 * ungeordnet. Nur der Nutzer übernimmt oder verwirft Vorgemerktes und beantwortet Abschlussvorschläge.
 */
import * as v from 'valibot'
import {
  CLOSING_DECISIONS,
  contextFactsSchema,
  factInputSchema,
  factOutcomeSchema,
  HELD_DECISIONS,
  type ClosingDecision,
  type ContextFacts,
  type FactInput,
  type FactOutcomeReply,
  type HeldDecision
} from '../../shared/work-contexts/events'
import { idSchema, workContextSchema, type WorkContext } from '../../shared/work-contexts/model'
import type { StoreReply } from './work-context-store'

const key = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const cause = v.pipe(v.string(), v.nonEmpty(), v.maxLength(2048))

/** Wohin ein Fakt gehört: ein genannter Stand (manuelle Prüfung) und die Herkunftsarbeitskopie. */
export interface FactPlace {
  contextId?: string | undefined
  checkoutId?: string | undefined
}

export type EventRequest =
  | { op: 'note-run'; projectId: string; session: string; runId: string; at: number }
  | { op: 'record-fact'; projectId: string; fact: FactInput; place: FactPlace; at: number }
  | { op: 'facts'; projectId: string; id: string }
  | { op: 'settle-held'; projectId: string; id: string; decision: HeldDecision; at: number }
  | { op: 'answer-closing'; projectId: string; id: string; cause: string; decision: ClosingDecision; at: number }

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextEventStore {
  /** Hält das Schreibziel der Session zu Beginn eines Laufs fest; ein zweiter Aufruf ändert nichts. */
  noteRun(projectId: string, session: string, runId: string): Reply<true>
  /** Ordnet zu, behandelt und hält fest; ein bekannter Schlüssel ergibt `repeat`. */
  recordFact(projectId: string, fact: FactInput, place?: FactPlace): Reply<FactOutcomeReply>
  /** Die Fakten des Stands, jüngste zuletzt, und die Antworten auf Abschlussvorschläge. */
  facts(projectId: string, id: string): Reply<ContextFacts>
  /**
   * Setzt einen pausierten oder abgeschlossenen Stand fort und übernimmt (`take`) oder verwirft (`skip`)
   * die vorgemerkten Fakten in einem Schritt; ein schon aktiver Stand entscheidet nur über das Vorgemerkte.
   */
  settleHeld(projectId: string, id: string, decision: HeldDecision): Reply<WorkContext>
  /** Antwortet auf einen Abschlussvorschlag; nur `complete` ändert den Zustand. */
  answerClosing(projectId: string, id: string, cause: string, decision: ClosingDecision): Reply<WorkContext>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => EventRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>
type Call = <T>(request: EventRequest, schema: v.GenericSchema<unknown, T>) => Reply<T>

const place = v.object({ contextId: v.optional(idSchema), checkoutId: v.optional(idSchema) })
const invalid = Promise.resolve({ reason: 'invalid' as const })

/** Die Methoden dieses Teils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function factStoreMethods(inContext: InContext, call: Call, now: () => number): WorkContextEventStore {
  return {
    noteRun: (projectId, session, runId) =>
      v.is(idSchema, projectId) && v.is(key, session) && v.is(key, runId)
        ? call({ op: 'note-run', projectId, session, runId, at: now() }, v.literal(true))
        : invalid,
    recordFact(projectId, fact, where = {}) {
      const read = v.safeParse(v.object({ fact: factInputSchema, place }), { fact, place: where })
      if (!read.success || !v.is(idSchema, projectId)) return invalid
      const { contextId, checkoutId } = read.output.place
      const clean = { ...(contextId && { contextId }), ...(checkoutId && { checkoutId }) }
      return call({ op: 'record-fact', projectId, fact: read.output.fact, place: clean, at: now() }, factOutcomeSchema)
    },
    facts: (projectId, id) =>
      inContext(projectId, id, undefined, () => ({ op: 'facts', projectId, id }), contextFactsSchema),
    settleHeld: (projectId, id, decision) =>
      inContext(
        projectId,
        id,
        [v.picklist(HELD_DECISIONS), decision],
        (input) => ({ op: 'settle-held', projectId, id, decision: input, at: now() }),
        workContextSchema
      ),
    answerClosing: (projectId, id, answered, decision) =>
      inContext(
        projectId,
        id,
        [v.object({ cause, decision: v.picklist(CLOSING_DECISIONS) }), { cause: answered, decision }],
        (input) => ({ op: 'answer-closing', projectId, id, ...input, at: now() }),
        workContextSchema
      )
  }
}
