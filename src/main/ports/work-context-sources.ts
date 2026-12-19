/**
 * Port „Arbeitsstände“, Teil Wissensquellen (M15, Ticket 63; D12, D14, D33, D54, ADR 0029). Eine
 * Session des Projekts `projectId` verknüpft Stände beliebiger Projekte als schreibgeschützte
 * Quellen. Allein die Verknüpfung erlaubt den Blick über das Projekt hinaus; alle übrigen Anfragen
 * bleiben auf ihr Projekt beschränkt. Verwendet ist eine Fassung erst nach `settleSources` mit
 * `sent` oder `unclear`; Verknüpfen und Bestätigen belegen nichts.
 */
import * as v from 'valibot'
import { newGrantSchema, type AgentRecipient } from '../../shared/work-contexts/access'
import { idSchema } from '../../shared/work-contexts/model'
import {
  sourceChoiceSchema,
  sourcePreviewSchema,
  sourceSectionSchema,
  sourceSelectionSchema,
  sourcesViewSchema,
  type SourceChoice,
  type SourcePreview,
  type SourceSelection,
  type SourcesView
} from '../../shared/work-contexts/sources'
import type { StoreReply } from './work-context-store'

const session = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const recipientSchema = newGrantSchema.entries.recipient
/** Was ein Auftrag am Ende erfährt: angenommen, ungewiss oder klar abgelehnt (dann nie gesendet). */
const SETTLED = ['sent', 'unclear', 'refused'] as const
type Settled = (typeof SETTLED)[number]

/** Eine reservierte Quelle: die gewählten Abschnitte der Fassung, gefiltert für diesen Agenten. */
const reservedItem = v.object({
  contextId: idSchema,
  /** Das Projekt der Quelle; es kann ein anderes sein als das der Session. */
  projectId: idSchema,
  title: v.string(),
  project: v.string(),
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  sections: v.array(sourceSectionSchema)
})
/** `none`: nichts vorbereitet; `repeat`: derselbe Auftrag schon reserviert, nichts geht neu hinaus. */
const reservation = v.variant('kind', [
  v.object({ kind: v.literal('none') }),
  v.object({ kind: v.literal('repeat') }),
  v.object({ kind: v.literal('reserved'), items: v.array(reservedItem) })
])
export type Reservation = v.InferOutput<typeof reservation>
export type ReservedSource = v.InferOutput<typeof reservedItem>

type Base = { projectId: string; session: string }
type Linked = Base & { contextId: string }
export type SourceRequest =
  | ({ op: 'sources' } & Base)
  | ({ op: 'source-preview' } & Linked)
  | ({ op: 'link-source'; at: number } & Linked)
  | ({ op: 'choose-source'; choice: SourceChoice; at: number } & Linked)
  | ({ op: 'unlink-source'; at: number } & Linked)
  | ({ op: 'revoke-source'; at: number } & Linked)
  | {
      op: 'prepare-source'
      projectId: string
      contextId: string
      recipient: AgentRecipient
      selection: SourceSelection
      at: number
    }
  | { op: 'reserve-sources'; projectId: string; recipient: AgentRecipient; commandId: string; at: number }
  | ({ op: 'settle-sources'; commandId: string; outcome: Settled } & Base)
  | {
      op: 'use-source'
      projectId: string
      contextId: string
      recipient: AgentRecipient
      commandId: string
      revision?: number | undefined
      at: number
    }

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextSourceStore {
  /** Quellen, Verwendungen und wählbare Stände aller Projekte für eine Session des Projekts. */
  sources(projectId: string, session: string): Reply<SourcesView>
  /** Die heute lesbaren Abschnitte der maßgeblichen Fassung einer verknüpften Quelle. */
  sourcePreview(projectId: string, session: string, contextId: string): Reply<SourcePreview>
  /** Verknüpft mit gespeicherter Vorbelegung; ein zweites Mal bleibt es bei der einen Wahl. */
  linkSource(projectId: string, session: string, contextId: string): Reply<true>
  chooseSource(projectId: string, session: string, contextId: string, choice: SourceChoice): Reply<true>
  /** Entfernt die Quelle und widerruft ihre Freigabe; Verwendungen bleiben belegt. */
  unlinkSource(projectId: string, session: string, contextId: string): Reply<true>
  /** Widerruft die Freigabe der Quelle für diese Session; die bestätigte Auswahl verfällt. */
  revokeSource(projectId: string, session: string, contextId: string): Reply<true>
  /** Bestätigt die Auswahl und gibt die Quelle dafür frei; übermittelt wird erst mit dem nächsten Auftrag. */
  prepareSource(
    projectId: string,
    contextId: string,
    recipient: AgentRecipient,
    selection: SourceSelection
  ): Reply<true>
  /** Prüft beim Versand alle bestätigten Auswahlen neu und merkt sie für diesen Auftrag vor. */
  reserveSources(projectId: string, recipient: AgentRecipient, commandId: string): Reply<Reservation>
  /** Nach der Antwort des Anbieters: verwendet, ungewiss oder, bei klarer Ablehnung, wieder bestätigt. */
  settleSources(projectId: string, session: string, commandId: string, outcome: Settled): Reply<true>
  /**
   * Das Werkzeug lädt eine Quelle nach (66): genau die bestätigte Fassung, sonst die zuletzt
   * verwendete, geprüft mit den heutigen Rechten und der Prüfsumme; belegt als Verwendung `sent`.
   * Eine andere `revision` gibt `invalid`, eine nicht mehr passende Prüfsumme `stale`.
   */
  useSource(
    projectId: string,
    contextId: string,
    recipient: AgentRecipient,
    commandId: string,
    revision?: number
  ): Reply<ReservedSource>
}

type Call = <T>(request: SourceRequest, schema: v.GenericSchema<unknown, T>) => Reply<T>

const invalid = Promise.resolve({ reason: 'invalid' } as const)
const base = v.object({ projectId: idSchema, session })
const linked = v.object({ ...base.entries, contextId: idSchema })
const commandId = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

/** Die Methoden dieses Teils mit derselben Prüfung an der Portgrenze wie der Hauptteil. */
export function sourceMethods(call: Call, now: () => number): WorkContextSourceStore {
  const at = () => now()
  function onLinked<T>(
    input: unknown,
    request: (ids: v.InferOutput<typeof linked>) => SourceRequest,
    schema: v.GenericSchema<unknown, T>
  ) {
    const read = v.safeParse(linked, input)
    return read.success ? call(request(read.output), schema) : invalid
  }
  const done = v.literal(true)
  return {
    sources: (projectId, id) =>
      v.is(base, { projectId, session: id })
        ? call({ op: 'sources', projectId, session: id }, sourcesViewSchema)
        : invalid,
    sourcePreview: (projectId, id, contextId) =>
      onLinked({ projectId, session: id, contextId }, (ids) => ({ op: 'source-preview', ...ids }), sourcePreviewSchema),
    linkSource: (projectId, id, contextId) =>
      onLinked({ projectId, session: id, contextId }, (ids) => ({ op: 'link-source', ...ids, at: at() }), done),
    chooseSource: (projectId, id, contextId, choice) =>
      v.is(sourceChoiceSchema, choice)
        ? onLinked(
            { projectId, session: id, contextId },
            (ids) => ({ op: 'choose-source', ...ids, choice, at: at() }),
            done
          )
        : invalid,
    unlinkSource: (projectId, id, contextId) =>
      onLinked({ projectId, session: id, contextId }, (ids) => ({ op: 'unlink-source', ...ids, at: at() }), done),
    revokeSource: (projectId, id, contextId) =>
      onLinked({ projectId, session: id, contextId }, (ids) => ({ op: 'revoke-source', ...ids, at: at() }), done),
    prepareSource: (projectId, contextId, recipient, selection) =>
      v.is(idSchema, projectId) &&
      v.is(idSchema, contextId) &&
      v.is(recipientSchema, recipient) &&
      v.is(sourceSelectionSchema, selection)
        ? call({ op: 'prepare-source', projectId, contextId, recipient, selection, at: at() }, done)
        : invalid,
    reserveSources: (projectId, recipient, id) =>
      v.is(idSchema, projectId) && v.is(recipientSchema, recipient) && v.is(commandId, id)
        ? call({ op: 'reserve-sources', projectId, recipient, commandId: id, at: at() }, reservation)
        : invalid,
    settleSources: (projectId, id, command, outcome) =>
      v.is(base, { projectId, session: id }) && v.is(commandId, command) && v.is(v.picklist(SETTLED), outcome)
        ? call({ op: 'settle-sources', projectId, session: id, commandId: command, outcome }, done)
        : invalid,
    useSource: (projectId, contextId, recipient, command, revision) =>
      v.is(idSchema, projectId) &&
      v.is(idSchema, contextId) &&
      v.is(recipientSchema, recipient) &&
      v.is(commandId, command) &&
      v.is(v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1))), revision)
        ? call(
            { op: 'use-source', projectId, contextId, recipient, commandId: command, revision, at: at() },
            reservedItem
          )
        : invalid
  }
}
