/**
 * Port „Arbeitsstände“, Teil Lebenszyklus, Verknüpfungen und Wiederverknüpfung (M15, Ticket 57).
 * Alles außerhalb der Revisionen wie Rechte und Struktur; nur der Nutzer ändert es. Der Zustand
 * sperrt im Bestand selbst: `update` prüft ihn in derselben Transaktion wie die Wirkung.
 */
import * as v from 'valibot'
import { withoutUndefined } from '../../shared/util/as-object'
import type { CheckoutFacts } from '../../shared/work-contexts/binding'
import { lifecycleActionSchema, type LifecycleAction } from '../../shared/work-contexts/lifecycle'
import { linkFields, linkSchema, validRef, type NewLink, type WorkContextLink } from '../../shared/work-contexts/links'
import { idSchema, workContextSchema, type WorkContext } from '../../shared/work-contexts/model'
import {
  relinkChoicesSchema,
  relinkTargetSchema,
  type RelinkChoices,
  type RelinkTarget
} from '../../shared/work-contexts/relink'
import type { StoreReply } from './work-context-store'

/** Eine neue Verknüpfung mit Arbeitskopie und gelesener Fassung, die der Dienst bestimmt. */
type StoredLink = NewLink & { checkout?: string | undefined; version?: string | undefined }
type Bound = { kind: 'bound'; projectId: string; checkoutId: string }

type ContextOp<K extends string, T = object> = { op: K; projectId: string; id: string } & T
export type LifecycleRequest =
  | ContextOp<'set-state', { action: LifecycleAction; at: number }>
  | ContextOp<'links'>
  | ContextOp<'link', { link: StoredLink; at: number }>
  | ContextOp<'unlink', { linkId: string }>
  | ContextOp<
      'confirm-link',
      { linkId: string; checkout?: string | undefined; version?: string | undefined; at: number }
    >
  | { op: 'projects'; facts: CheckoutFacts }
  | { op: 'relink'; facts: CheckoutFacts; target: RelinkTarget; at: number }

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextLifecycleStore {
  /** Wechselt den Zustand; eine Aktion, die im Zustand nicht gilt, ergibt `invalid`. */
  setState(projectId: string, id: string, action: LifecycleAction): Reply<WorkContext>
  links(projectId: string, id: string): Reply<WorkContextLink[]>
  /** Dieselbe Art mit demselben Verweis gibt es je Stand einmal; ein zweites Mal liefert die vorhandene. */
  link(projectId: string, id: string, link: StoredLink): Reply<WorkContextLink>
  /** Entfernt nur die Verknüpfung; ein schon fehlender gilt als entfernt. */
  unlink(projectId: string, id: string, linkId: string): Reply<true>
  /** Übernimmt die heutige Fassung einer Datei in der Arbeitskopie des Fensters. */
  confirmLink(
    projectId: string,
    id: string,
    linkId: string,
    seen: { checkout?: string | undefined; version?: string | undefined }
  ): Reply<WorkContextLink>
  /** Die Projekte zur Wahl, wenn die Arbeitskopie unklar ist; sonst `stale`. */
  projects(facts: CheckoutFacts): Reply<RelinkChoices>
  /** Bindet die unklare Arbeitskopie an das gewählte Projekt; danach ist sie bekannt. */
  relink(facts: CheckoutFacts, target: RelinkTarget): Reply<Bound>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => LifecycleRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>
type Call = <T>(request: LifecycleRequest, schema: v.GenericSchema<unknown, T>) => Reply<T>

const version = v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)))
const storedLink = v.pipe(
  v.object({ ...linkFields, checkout: v.optional(idSchema), version }),
  v.check((input) => validRef(input.kind, input.ref))
)
const seenSchema = v.object({ linkId: idSchema, checkout: v.optional(idSchema), version })
const bound = v.object({ kind: v.literal('bound'), projectId: idSchema, checkoutId: idSchema })

/** Die Methoden dieses Teils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function lifecycleMethods(
  inContext: InContext,
  call: Call,
  facts: v.GenericSchema<unknown, CheckoutFacts>,
  now: () => number
): WorkContextLifecycleStore {
  const invalid = Promise.resolve({ reason: 'invalid' } as const)
  return {
    setState: (projectId, id, action) =>
      inContext(
        projectId,
        id,
        [lifecycleActionSchema, action],
        (input) => ({ op: 'set-state', projectId, id, action: input, at: now() }),
        workContextSchema
      ),
    links: (projectId, id) =>
      inContext(projectId, id, undefined, () => ({ op: 'links', projectId, id }), v.array(linkSchema)),
    link: (projectId, id, link) =>
      inContext(
        projectId,
        id,
        [storedLink, link],
        (input) => ({ op: 'link', projectId, id, link: withoutUndefined(input), at: now() }),
        linkSchema
      ),
    unlink: (projectId, id, linkId) =>
      inContext(
        projectId,
        id,
        [idSchema, linkId],
        (input) => ({ op: 'unlink', projectId, id, linkId: input }),
        v.literal(true)
      ),
    confirmLink: (projectId, id, linkId, seen) =>
      inContext(
        projectId,
        id,
        [seenSchema, { linkId, ...seen }],
        (input) => ({ op: 'confirm-link', projectId, id, ...withoutUndefined(input), at: now() }),
        linkSchema
      ),
    projects: (input) => (v.is(facts, input) ? call({ op: 'projects', facts: input }, relinkChoicesSchema) : invalid),
    relink: (input, target) =>
      v.is(facts, input) && v.is(relinkTargetSchema, target)
        ? call({ op: 'relink', facts: input, target, at: now() }, bound)
        : invalid
  }
}
