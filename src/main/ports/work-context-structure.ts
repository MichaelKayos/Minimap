/**
 * Port „Arbeitsstände“, Teil Struktur (M15, Ticket 54): Reihenfolge, Namen, Sichtbarkeit und
 * Grundkontext der Abschnitte eines Stands, außerhalb der Revisionen wie die Rechte (Teil
 * `work-context-access.ts`). Nur der Nutzer ändert sie. Ein Abschnitt ohne Zeile (etwa aus der Zeit
 * vor Ticket 54) erhält beim ersten Ändern eine als eigener Abschnitt; seine Rechte bleiben.
 */
import * as v from 'valibot'
import {
  sectionChangeSchema,
  sectionKeySchema,
  sectionNameSchema,
  structureSchema,
  type SectionChange,
  type SectionLayout
} from '../../shared/work-contexts/structure'
import type { StoreReply } from './work-context-store'

type ContextOp<K extends string, T = object> = { op: K; projectId: string; id: string } & T
export type StructureRequest =
  | ContextOp<'structure'>
  | ContextOp<'set-section', { change: SectionChange; at: number }>
  | ContextOp<'move-section', { section: string; position: number; at: number }>
  | ContextOp<'add-section', { name: string; at: number }>

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextStructureStore {
  /** Die Abschnitte mit Zeile in ihrer Reihenfolge. */
  structure(projectId: string, id: string): Reply<SectionLayout[]>
  /** Name, Sichtbarkeit und Grundkontext eines Abschnitts; Art, Inhalt und Rechte bleiben. */
  setSection(projectId: string, id: string, change: SectionChange): Reply<SectionLayout[]>
  /** Verschiebt einen Abschnitt an `position` (ab 0); die anderen rücken nach. */
  moveSection(projectId: string, id: string, section: string, position: number): Reply<SectionLayout[]>
  /** Ein eigener Abschnitt am Ende: privat, ohne Grundkontext, Export und Automatik (D34). */
  addSection(projectId: string, id: string, name: string): Reply<SectionLayout[]>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => StructureRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>

const move = v.object({
  section: sectionKeySchema,
  position: v.pipe(v.number(), v.safeInteger(), v.minValue(0))
})

/** Die Methoden des Strukturteils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function structureMethods(inContext: InContext, now: () => number): WorkContextStructureStore {
  return {
    structure: (projectId, id) =>
      inContext(projectId, id, undefined, () => ({ op: 'structure', projectId, id }), structureSchema),
    setSection: (projectId, id, change) =>
      inContext(
        projectId,
        id,
        [sectionChangeSchema, change],
        (input) => ({ op: 'set-section', projectId, id, change: input, at: now() }),
        structureSchema
      ),
    moveSection: (projectId, id, section, position) =>
      inContext(
        projectId,
        id,
        [move, { section, position }],
        (input) => ({ op: 'move-section', projectId, id, ...input, at: now() }),
        structureSchema
      ),
    addSection: (projectId, id, name) =>
      inContext(
        projectId,
        id,
        [sectionNameSchema, name],
        (input) => ({ op: 'add-section', projectId, id, name: input, at: now() }),
        structureSchema
      )
  }
}
