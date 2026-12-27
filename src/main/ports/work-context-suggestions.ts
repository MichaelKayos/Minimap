/**
 * Port „Arbeitsstände“, Teil Beiträge der Agenten (M15, Ticket 61; ADR 0029). Ein Agent reicht mit
 * `as` Änderungen ein; der Bestand entscheidet je Änderung mit der zentralen Prüfung in derselben
 * Transaktion: direkt über den gewöhnlichen Änderungsweg (`update`) oder als offener Vorschlag.
 * Vorschläge lesen, annehmen, ablehnen und eine Ablehnung zurücknehmen kann nur der Nutzer; diese
 * Methoden nehmen deshalb kein `as`.
 */
import * as v from 'valibot'
import { withoutUndefined } from '../../shared/util/as-object'
import {
  acceptInputSchema,
  contributionInputSchema,
  contributionOutcomeSchema,
  contributionsSchema,
  type AcceptInput,
  type ContributionInput,
  type ContributionOutcome,
  type Contributions
} from '../../shared/work-contexts/suggestions'
import { idSchema, workContextSchema, type WorkContext } from '../../shared/work-contexts/model'
import { accessScopeSchema, type AccessScope } from './work-context-access'
import type { StoreReply } from './work-context-store'

type ContextOp<K extends string, T = object> = { op: K; projectId: string; id: string } & T
export type SuggestionRequest =
  | ContextOp<'contribute', ContributionInput & { as: AccessScope }>
  | ContextOp<'contributions'>
  | ContextOp<'accept', AcceptInput & { suggestionId: string; at: number }>
  | ContextOp<'reject', { suggestionId: string; at: number }>
  | ContextOp<'reopen-suggestion', { suggestionId: string }>

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextSuggestionStore {
  /** Ein Beitrag eines Agenten; dieselbe Vorgangs-ID mit gleichem Inhalt wirkt einmal. */
  contribute(projectId: string, id: string, input: ContributionInput, as: AccessScope): Reply<ContributionOutcome>
  /** Offene Vorschläge und die Herkunft der heutigen Fassungen. */
  contributions(projectId: string, id: string): Reply<Contributions>
  /** Nimmt einen offenen Vorschlag an, nach erneuter Prüfung von Basis, Zustand und Rechten. */
  accept(projectId: string, id: string, suggestionId: string, input: AcceptInput): Reply<WorkContext>
  /** Lehnt ab; der Inhalt bleibt unverändert. */
  reject(projectId: string, id: string, suggestionId: string): Reply<true>
  /** Nimmt eine Ablehnung zurück; der Vorschlag ist wieder offen. */
  reopenSuggestion(projectId: string, id: string, suggestionId: string): Reply<true>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => SuggestionRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>

/** Die Methoden des Beitragsteils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function suggestionMethods(inContext: InContext, now: () => number): WorkContextSuggestionStore {
  const contribution = v.object({ value: contributionInputSchema, as: accessScopeSchema })
  const acceptance = v.object({ suggestionId: idSchema, value: acceptInputSchema })
  return {
    contribute: (projectId, id, input, as) =>
      inContext(
        projectId,
        id,
        [contribution, { value: input, as }],
        (read) => ({ op: 'contribute', projectId, id, ...withoutUndefined(read.value), as: read.as }),
        contributionOutcomeSchema
      ),
    contributions: (projectId, id) =>
      inContext(projectId, id, undefined, () => ({ op: 'contributions', projectId, id }), contributionsSchema),
    accept: (projectId, id, suggestionId, input) =>
      inContext(
        projectId,
        id,
        [acceptance, { suggestionId, value: input }],
        (read) => ({
          op: 'accept',
          projectId,
          id,
          suggestionId: read.suggestionId,
          ...withoutUndefined(read.value),
          at: now()
        }),
        workContextSchema
      ),
    reject: (projectId, id, suggestionId) =>
      inContext(
        projectId,
        id,
        [idSchema, suggestionId],
        (read) => ({ op: 'reject', projectId, id, suggestionId: read, at: now() }),
        v.literal(true)
      ),
    reopenSuggestion: (projectId, id, suggestionId) =>
      inContext(
        projectId,
        id,
        [idSchema, suggestionId],
        (read) => ({ op: 'reopen-suggestion', projectId, id, suggestionId: read }),
        v.literal(true)
      )
  }
}
