/**
 * Port „Arbeitsstände“, Teil Zuordnung der Arbeitskopien (M15, Ticket 75; ADR 0032). Außerhalb der
 * Revisionen wie Verknüpfungen: Eine Zuordnung ergibt keine Revision, keinen Zustandswechsel und
 * keine Freigabe. Nur der Nutzer ändert sie; Arbeitskopie und Projekt bestimmt der Dienst.
 */
import * as v from 'valibot'
import {
  assignmentPathSchema,
  storedAssignmentSchema,
  type StoredAssignment
} from '../../shared/work-contexts/assignments'
import { idSchema } from '../../shared/work-contexts/model'
import type { StoreReply } from './work-context-store'

/** Die Arbeitskopie einer Zuordnung, wie der Dienst sie gebunden und beobachtet hat. */
interface AssignedCheckout {
  checkoutId: string
  path: string
  folder: string
}

export type AssignmentRequest =
  | { op: 'assignments'; projectId: string }
  | { op: 'assign'; projectId: string; id: string; checkout: AssignedCheckout; at: number }
  | { op: 'unassign'; projectId: string; id: string; checkoutId: string }

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextAssignmentStore {
  /** Alle Paare des Projekts, auch zu archivierten Ständen und fehlenden Arbeitskopien. */
  assignments(projectId: string): Reply<StoredAssignment[]>
  /** Ordnet zu; ein zweites Mal bleibt es bei der einen Zuordnung. Die Kopie muss zum Projekt gehören. */
  assign(projectId: string, id: string, checkout: AssignedCheckout): Reply<true>
  /** Hebt nur die Zuordnung auf; Stand und Arbeitskopie bleiben. Eine fehlende gilt als aufgehoben. */
  unassign(projectId: string, id: string, checkoutId: string): Reply<true>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => AssignmentRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>
type Call = <T>(request: AssignmentRequest, schema: v.GenericSchema<unknown, T>) => Reply<T>

const checkoutSchema = v.object({
  checkoutId: idSchema,
  path: assignmentPathSchema,
  folder: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
})

/** Die Methoden dieses Teils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function assignmentMethods(inContext: InContext, call: Call, now: () => number): WorkContextAssignmentStore {
  return {
    assignments: (projectId) =>
      v.is(idSchema, projectId)
        ? call({ op: 'assignments', projectId }, v.array(storedAssignmentSchema))
        : Promise.resolve({ reason: 'invalid' }),
    assign: (projectId, id, checkout) =>
      inContext(
        projectId,
        id,
        [checkoutSchema, checkout],
        (input) => ({ op: 'assign', projectId, id, checkout: input, at: now() }),
        v.literal(true)
      ),
    unassign: (projectId, id, checkoutId) =>
      inContext(
        projectId,
        id,
        [idSchema, checkoutId],
        (input) => ({ op: 'unassign', projectId, id, checkoutId: input }),
        v.literal(true)
      )
  }
}
