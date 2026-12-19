/**
 * Port „Arbeitsstände“, Teil Versionen (M15, Ticket 56; D13, D25, ADR 0028): zwei Fassungen
 * vergleichen, Meilensteine benennen und eine frühere Fassung ganz oder teilweise wiederherstellen.
 * Mit `as` prüft der Bestand jeden Zugriff mit den heutigen Rechten; eine frühere Fassung bringt
 * keine früheren Rechte mit, Abschnitte, die der Empfänger heute nicht lesen darf, fehlen.
 * Wiederherstellen ist eine gewöhnliche Änderung mit Vorgangs-ID und Ausgangsrevision: Es entsteht
 * eine neue Revision, gleichzeitig geänderte Einträge werden zum Konflikt, nichts wird umgeschrieben.
 */
import * as v from 'valibot'
import { provenanceSchema, type Provenance } from '../../shared/work-contexts/entries'
import {
  comparisonSchema,
  milestoneNameSchema,
  milestoneSchema,
  restoreSelectionSchema,
  type Comparison,
  type Milestone,
  type RestoreSelection
} from '../../shared/work-contexts/history'
import { idSchema, revisionSchema, workContextSchema, type WorkContext } from '../../shared/work-contexts/model'
import { accessScopeSchema, type AccessScope } from './work-context-access'
import type { StoreReply } from './work-context-store'

export interface RestoreInput {
  /** Gleiche ID mit gleichem Inhalt wirkt einmal. */
  operationId: string
  /** Die Revision, die der Nutzer vor sich hatte; seither geänderte Einträge werden zum Konflikt. */
  base: number
  /** Die wiederherzustellende Fassung; höchstens `base`. */
  from: number
  selection: RestoreSelection
  provenance: Provenance
}

type ContextOp<K extends string, T = object> = { op: K; projectId: string; id: string } & T
type Guarded = { as?: AccessScope | undefined }
export type HistoryRequest =
  | ContextOp<'milestones', Guarded>
  | ContextOp<'mark', { revision: number; name: string; at: number } & Guarded>
  | ContextOp<'compare', { from: number; to: number } & Guarded>
  | ContextOp<'restore', RestoreInput & { at: number } & Guarded>

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextHistoryStore {
  /** Die Meilensteine eines Stands, älteste Revision zuerst. */
  milestones(projectId: string, id: string, as?: AccessScope): Reply<Milestone[]>
  /** Benennt eine Revision als Meilenstein oder benennt ihn um; nur der Nutzer. */
  mark(projectId: string, id: string, revision: number, name: string, as?: AccessScope): Reply<Milestone[]>
  /** Zwei beliebige Fassungen samt Urheber und Zeitpunkt. */
  compare(projectId: string, id: string, from: number, to: number, as?: AccessScope): Reply<Comparison>
  /** Bringt die gewählten Einträge auf die Fassung `from`, als neue Revision. */
  restore(projectId: string, id: string, input: RestoreInput, as?: AccessScope): Reply<WorkContext>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => HistoryRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>

/** Ohne `undefined`-Felder: Der Vorgang vergleicht seinen Inhalt Feld für Feld. */
const scoped = (as: AccessScope | undefined) => (as ? { as } : {})
const guarded = <S extends v.GenericSchema>(schema: S) => v.object({ value: schema, as: v.optional(accessScopeSchema) })

const restoreInput = v.object({
  operationId: idSchema,
  base: revisionSchema,
  from: revisionSchema,
  selection: restoreSelectionSchema,
  provenance: provenanceSchema
})
const pair = v.object({ from: revisionSchema, to: revisionSchema })
const naming = v.object({ revision: revisionSchema, name: milestoneNameSchema })

/** Die Methoden des Versionsteils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function historyMethods(inContext: InContext, now: () => number): WorkContextHistoryStore {
  const milestones = v.array(milestoneSchema)
  return {
    milestones: (projectId, id, as) =>
      inContext(
        projectId,
        id,
        [guarded(v.undefined()), { value: undefined, as }],
        (input) => ({ op: 'milestones', projectId, id, ...scoped(input.as) }),
        milestones
      ),
    mark: (projectId, id, revision, name, as) =>
      inContext(
        projectId,
        id,
        [guarded(naming), { value: { revision, name }, as }],
        (input) => ({ op: 'mark', projectId, id, ...input.value, at: now(), ...scoped(input.as) }),
        milestones
      ),
    compare: (projectId, id, from, to, as) =>
      inContext(
        projectId,
        id,
        [guarded(pair), { value: { from, to }, as }],
        (input) => ({ op: 'compare', projectId, id, ...input.value, ...scoped(input.as) }),
        comparisonSchema
      ),
    restore: (projectId, id, restore, as) =>
      inContext(
        projectId,
        id,
        [guarded(restoreInput), { value: restore, as }],
        (input) => ({ op: 'restore', projectId, id, ...input.value, at: now(), ...scoped(input.as) }),
        workContextSchema
      )
  }
}
