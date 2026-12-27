/**
 * Port „Arbeitsstände“ (M15, Ticket 49): der private, lokale Bestand im Nutzerdatenordner,
 * nie eine Datei im Projekt. Unabhängig von Quellchat und Git-Historie; ohne Netzwerk und Konto.
 * Umgesetzt mit `node:sqlite` in `adapters/sqlite/work-contexts.ts` (Forschung 47).
 *
 * Projekte, Arbeitsstände, Einträge und Vorgänge haben zufällige, nie wiederverwendete IDs. Jede schreibende
 * Transaktion erhöht die Bestandsgeneration; Revisionen tragen sie. Seit Ticket 50 sichert jede
 * Änderung Einträge, Revision mit Urheber und Quellsession, Historie, Konflikte und den Vorgang
 * in einer Transaktion; Entwürfe liegen getrennt vom bestätigten Inhalt. Abschnittsrechte (51),
 * Vorlagen und Aufgaben (54), Meilensteine (56), Lebenszyklus und Verknüpfungen (57) folgen mit
 * weiteren Schemaschritten.
 *
 * Sicherungen (Forschung 47): Den aktiven Bestand nie durch eine ältere Kopie ersetzen. Eine
 * Sicherung ist eine isolierte Eingabe, die erst gegen Löschstand und Rechte abzugleichen ist.
 * Eine Rücksicherung gibt es hier nicht.
 */
import * as v from 'valibot'
import { withoutUndefined } from '../../shared/util/as-object'
import type { Refused } from '../../shared/file-problem'
import { deniedSchema, type Denied } from '../../shared/work-contexts/access'
import type { CheckoutFacts } from '../../shared/work-contexts/binding'
import {
  draftSchema,
  ENTRY_LIMITS,
  entryChangeSchema,
  entrySchema,
  historyItemSchema,
  provenanceSchema,
  textLength,
  type EntryChange,
  type HistoryItem,
  type Provenance,
  type WorkContextDraftState,
  type WorkContextEntry
} from '../../shared/work-contexts/entries'
import {
  idSchema,
  revisionSchema,
  UNCLEAR_CAUSES,
  WORK_CONTEXT_REASONS,
  workContextRevisionSchema,
  workContextSchema,
  workContextSummarySchema,
  workContextTitle,
  type UnclearCause,
  type WorkContext,
  type WorkContextReason,
  type WorkContextRevision,
  type WorkContextSummary
} from '../../shared/work-contexts/model'
import {
  accessMethods,
  accessScopeSchema,
  type AccessRequest,
  type AccessScope,
  type WorkContextAccessStore
} from './work-context-access'
import { structureMethods, type StructureRequest, type WorkContextStructureStore } from './work-context-structure'
import { lifecycleMethods, type LifecycleRequest, type WorkContextLifecycleStore } from './work-context-lifecycle'
import { templateSchema, type TemplateId } from '../../shared/work-contexts/templates'
import { historyMethods, type HistoryRequest, type WorkContextHistoryStore } from './work-context-history'
import { assignmentMethods, type AssignmentRequest, type WorkContextAssignmentStore } from './work-context-assignments'
import { suggestionMethods, type SuggestionRequest, type WorkContextSuggestionStore } from './work-context-suggestions'
import { sessionMethods, type SessionRequest, type WorkContextSessionStore } from './work-context-sessions'
import { sourceMethods, type SourceRequest, type WorkContextSourceStore } from './work-context-sources'
import { derivationMethods, type DerivationRequest, type WorkContextDerivationStore } from './work-context-derivations'
import { factStoreMethods, type EventRequest, type WorkContextEventStore } from './work-context-events'
import {
  continuationMethods,
  type ContinuationRequest,
  type WorkContextContinuationStore
} from './work-context-continuations'
import { exchangeMethods, type ExchangeRequest, type WorkContextExchangeStore } from './work-context-exchanges'
import { deletionMethods, type DeletionRequest, type WorkContextDeletionStore } from './work-context-deletion'

/** Ein Ergebnis, eine Ablehnung des Bestands oder der zentralen Zugriffsprüfung (Ticket 51). */
export type StoreReply<T> = { value: T } | Refused<WorkContextReason> | Denied

/** Projekt und Arbeitskopie, oder warum eine manuelle Wiederverknüpfung nötig ist. */
type ProjectBinding =
  | { kind: 'bound'; projectId: string; checkoutId: string }
  | { kind: 'unclear'; cause: UnclearCause }

export interface NewWorkContext {
  /** Gleiche ID mit gleichem Inhalt legt nur einmal an. */
  operationId: string
  title: string
  entries: WorkContextEntry[]
  provenance: Provenance
  /** Die Vorlage; ihre Struktur und Rechte werden beim Anlegen in den Stand kopiert (Ticket 54). */
  purpose?: 'package' | undefined
  template?: TemplateId | undefined
}

export interface WorkContextChange {
  /** Gleiche ID mit gleichem Inhalt wirkt einmal; mit anderem Inhalt `operation-reused`. */
  operationId: string
  /** Die Revision, auf der die Änderung beruht; zusammengeführt wird je Eintrag. */
  base: number
  /** Ohne Titel bleibt der bisherige. */
  title?: string | undefined
  /** Die Revision, deren Titel der Schreiber vor sich hatte; sonst `base`. */
  titleBase?: number | undefined
  /** Je Änderung gilt ihre eigene `base`, sonst die des Vorgangs. */
  changes: EntryChange[]
  provenance: Provenance
  /** Der Entwurf, den diese Änderung bestätigt; er entfällt in derselben Transaktion. */
  draftId?: string | undefined
  /**
   * Konflikte, die diese Änderung entscheidet (55): Die gewählte Fassung steht in `changes` oder
   * `title`, ohne Änderung bleibt die behaltene. Hat sich die behaltene Fassung seit `base` geändert,
   * lehnt der Bestand mit `stale` ab: neu vergleichen. Nur der Nutzer entscheidet.
   */
  resolve?: string[] | undefined
  /** Entschiedene Konflikte, deren behaltene Fassung blieb, wieder öffnen: Ablehnen zurücknehmen. */
  reopen?: string[] | undefined
}

export type DraftInput = Omit<WorkContextDraftState, 'saved'> & { known?: number | undefined }

/**
 * Mit `as` prüft der Bestand jeden Zugriff zentral (Ticket 51) in derselben Transaktion: Liste und
 * Historie nur mit gültiger Freigabe, Inhalte nur aus Abschnitten, die der Empfänger heute lesen
 * darf, auch für frühere Revisionen; Änderungen nur mit `apply` für jeden berührten Abschnitt.
 * Ohne `as` liest und schreibt der Eigentümer (Tests und Wartung); der Dienst setzt es immer.
 */
export interface WorkContextStore
  extends
    WorkContextAccessStore,
    WorkContextStructureStore,
    WorkContextLifecycleStore,
    WorkContextHistoryStore,
    WorkContextAssignmentStore,
    WorkContextSuggestionStore,
    WorkContextSessionStore,
    WorkContextSourceStore,
    WorkContextDerivationStore,
    WorkContextEventStore,
    WorkContextContinuationStore,
    WorkContextExchangeStore,
    WorkContextDeletionStore {
  /** Ordnet die Arbeitskopie zu; legt Projekt und Bindung nur bei eindeutigem Befund an. */
  bind(facts: CheckoutFacts): Promise<StoreReply<ProjectBinding>>
  /** Ohne `archived` alle außer den archivierten; mit `archived` nur diese (Ticket 57). */
  list(projectId: string, as?: AccessScope, archived?: boolean): Promise<StoreReply<WorkContextSummary[]>>
  /** Legt den Stand mit seiner ersten Revision in einer Transaktion an. */
  create(projectId: string, draft: NewWorkContext): Promise<StoreReply<WorkContext>>
  /** `not-found` auch für einen Stand eines anderen Projekts. */
  read(projectId: string, id: string, as?: AccessScope): Promise<StoreReply<WorkContext>>
  /** Der Inhalt zu einer früheren Revision samt Herkunft, gefiltert nach den heutigen Rechten. */
  revision(projectId: string, id: string, revision: number, as?: AccessScope): Promise<StoreReply<WorkContextRevision>>
  /** Alle Revisionen, älteste zuerst. */
  history(projectId: string, id: string, as?: AccessScope): Promise<StoreReply<HistoryItem[]>>
  /** Führt je Eintrag zusammen und hängt eine neue Revision an; frühere bleiben unverändert. */
  update(projectId: string, id: string, change: WorkContextChange, as?: AccessScope): Promise<StoreReply<WorkContext>>
  drafts(projectId: string, id: string): Promise<StoreReply<WorkContextDraftState[]>>
  /** Sichert einen Entwurf, ohne den bestätigten Inhalt zu berühren. */
  saveDraft(projectId: string, id: string, draft: DraftInput): Promise<StoreReply<WorkContextDraftState>>
  /** Verwirft ausdrücklich; ein schon fehlender Entwurf gilt als verworfen. */
  discardDraft(projectId: string, id: string, draftId: string): Promise<StoreReply<true>>
  close(): Promise<StoreReply<true>>
}

type ContextOp<K extends string, T = object> = { op: K; projectId: string; id: string } & T
/** Die Prüfung des Empfängers, falls gesetzt. */
type Guarded = { as?: AccessScope | undefined }
export type WorkContextRequest =
  | { op: 'bind'; facts: CheckoutFacts; at: number }
  | ({ op: 'list'; projectId: string; archived?: boolean | undefined } & Guarded)
  | ({ op: 'create'; projectId: string; at: number } & NewWorkContext)
  | ContextOp<'read', Guarded>
  | ContextOp<'revision', { revision: number } & Guarded>
  | ContextOp<'history', Guarded>
  | ContextOp<'update', WorkContextChange & { at: number } & Guarded>
  | ContextOp<'drafts'>
  | ContextOp<'save-draft', { draft: DraftInput; at: number }>
  | ContextOp<'discard-draft', { draftId: string }>
  | AccessRequest
  | StructureRequest
  | LifecycleRequest
  | HistoryRequest
  | AssignmentRequest
  | SuggestionRequest
  | SessionRequest
  | SourceRequest
  | DerivationRequest
  | EventRequest
  | ContinuationRequest
  | ExchangeRequest
  | DeletionRequest
  | { op: 'close' }

const facts = v.variant('kind', [
  v.strictObject({ kind: v.literal('unreadable') }),
  v.strictObject({
    kind: v.picklist(['git', 'folder']),
    path: v.pipe(v.string(), v.nonEmpty()),
    folder: v.pipe(v.string(), v.nonEmpty()),
    anchor: v.pipe(v.string(), v.nonEmpty()),
    anchorPath: v.pipe(v.string(), v.nonEmpty())
  })
])
const binding = v.variant('kind', [
  v.object({ kind: v.literal('bound'), projectId: idSchema, checkoutId: idSchema }),
  v.object({ kind: v.literal('unclear'), cause: v.picklist(UNCLEAR_CAUSES) })
])
const failure = v.object({ reason: v.picklist(WORK_CONTEXT_REASONS) })
const withinText = (items: (WorkContextEntry | EntryChange)[]) => textLength(items) <= ENTRY_LIMITS.text
const entryList = v.pipe(
  v.array(entrySchema),
  v.maxLength(ENTRY_LIMITS.entries),
  v.check((items: WorkContextEntry[]) => withinText(items))
)
const changeList = v.pipe(
  v.array(entryChangeSchema),
  v.maxLength(ENTRY_LIMITS.entries),
  v.check((items: EntryChange[]) => withinText(items))
)
const optionalTitle = v.optional(workContextTitle)
const conflictIds = v.pipe(v.array(idSchema), v.maxLength(ENTRY_LIMITS.entries))
const newContext = v.object({
  operationId: idSchema,
  title: workContextTitle,
  entries: entryList,
  provenance: provenanceSchema,
  purpose: v.optional(v.literal('package')),
  template: v.optional(templateSchema)
})
const change = v.object({
  operationId: idSchema,
  base: revisionSchema,
  title: optionalTitle,
  titleBase: v.optional(revisionSchema),
  changes: changeList,
  provenance: provenanceSchema,
  draftId: v.optional(idSchema),
  resolve: v.optional(conflictIds),
  reopen: v.optional(conflictIds)
})
const draftInput = v.object({
  id: idSchema,
  base: revisionSchema,
  operationId: idSchema,
  title: v.optional(v.pipe(v.string(), v.maxLength(ENTRY_LIMITS.label))),
  titleBase: v.optional(revisionSchema),
  changes: changeList,
  /**
   * Der Sicherungsstand der Zeile, den das Fenster zuletzt kannte (P1-7); ohne ihn darf es keine Zeile geben.
   * Weicht er ab, sicherte inzwischen ein anderes Fenster: `stale` statt Überschreiben.
   */
  known: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0)))
})
const ids = v.object({ projectId: idSchema, id: idSchema })

/** Eine Ablehnung des Bestands oder der Prüfung, oder die Antwort nach Schema; sonst `corrupt`. */
function answer<T>(reply: unknown, schema: v.GenericSchema<unknown, T>): StoreReply<T> {
  const refused = v.safeParse(v.union([failure, deniedSchema]), reply)
  if (refused.success) return refused.output
  const read = v.safeParse(schema, reply)
  return read.success ? { value: read.output } : { reason: 'corrupt' }
}

/** Gemeinsame Prüfung an der Portgrenze: Eingaben vor dem Senden, Antworten mit Schema. */
export function workContextClient(
  send: (request: WorkContextRequest) => Promise<unknown>,
  now: () => number = Date.now
): WorkContextStore {
  let closed = false
  async function call<T>(request: WorkContextRequest, schema: v.GenericSchema<unknown, T>): Promise<StoreReply<T>> {
    if (closed) return { reason: 'storage' }
    closed = request.op === 'close'
    return answer(await send(request), schema)
  }
  const invalid = { reason: 'invalid' } as const
  /** Prüft Projekt und Stand, dazu eine Eingabe; erst dann geht die Anfrage hinaus. */
  async function inContext<I, T>(
    projectId: string,
    id: string,
    input: [v.GenericSchema<unknown, I>, unknown] | undefined,
    request: (input: I) => WorkContextRequest,
    schema: v.GenericSchema<unknown, T>
  ): Promise<StoreReply<T>> {
    if (!v.is(ids, { projectId, id })) return invalid
    const read = input ? v.safeParse(input[0], input[1]) : { success: true as const, output: undefined as I }
    return read.success ? call(request(read.output), schema) : invalid
  }
  /** Die Prüfung des Empfängers als Teil der Eingabe; ungültig ist die ganze Anfrage. */
  const guarded = <S extends v.GenericSchema>(schema: S) =>
    v.object({ value: schema, as: v.optional(accessScopeSchema) })
  const plain = v.object({ as: v.optional(accessScopeSchema) })
  return {
    bind: async (input) => (v.is(facts, input) ? call({ op: 'bind', facts: input, at: now() }, binding) : invalid),
    list: async (projectId, as, archived) =>
      v.is(idSchema, projectId) && v.is(v.optional(accessScopeSchema), as)
        ? call(
            { op: 'list', projectId, ...withoutUndefined({ as, archived: archived || undefined }) },
            v.array(workContextSummarySchema)
          )
        : invalid,
    async create(projectId, input) {
      const read = v.safeParse(newContext, input)
      if (!read.success || !v.is(idSchema, projectId)) return invalid
      return call({ op: 'create', projectId, at: now(), ...withoutUndefined(read.output) }, workContextSchema)
    },
    read: (projectId, id, as) =>
      inContext(
        projectId,
        id,
        [plain, { as }],
        (input) => ({ op: 'read', projectId, id, ...withoutUndefined({ as: input.as }) }),
        workContextSchema
      ),
    revision: (projectId, id, revision, as) =>
      inContext(
        projectId,
        id,
        [guarded(revisionSchema), { value: revision, as }],
        (input) => ({ op: 'revision', projectId, id, revision: input.value, ...withoutUndefined({ as: input.as }) }),
        workContextRevisionSchema
      ),
    history: (projectId, id, as) =>
      inContext(
        projectId,
        id,
        [plain, { as }],
        (input) => ({ op: 'history', projectId, id, ...withoutUndefined({ as: input.as }) }),
        v.array(historyItemSchema)
      ),
    update: (projectId, id, input, as) =>
      inContext(
        projectId,
        id,
        [guarded(change), { value: input, as }],
        (output) => ({
          op: 'update',
          projectId,
          id,
          at: now(),
          ...withoutUndefined(output.value),
          ...withoutUndefined({ as: output.as })
        }),
        workContextSchema
      ),
    ...accessMethods(inContext, now),
    ...structureMethods(inContext, now),
    ...lifecycleMethods(inContext, call, facts, now),
    ...historyMethods(inContext, now),
    ...assignmentMethods(inContext, call, now),
    ...suggestionMethods(inContext, now),
    ...sessionMethods(inContext, call, now),
    ...sourceMethods(call, now),
    ...derivationMethods(inContext, now),
    ...continuationMethods(inContext, call, now),
    ...factStoreMethods(inContext, call, now),
    ...exchangeMethods(inContext, now),
    ...deletionMethods(inContext, call, now),
    drafts: (projectId, id) =>
      inContext(projectId, id, undefined, () => ({ op: 'drafts', projectId, id }), v.array(draftSchema)),
    saveDraft: (projectId, id, input) =>
      inContext(
        projectId,
        id,
        [draftInput, input],
        (draft) => ({ op: 'save-draft', projectId, id, draft: withoutUndefined(draft), at: now() }),
        draftSchema
      ),
    discardDraft: (projectId, id, draftId) =>
      inContext(
        projectId,
        id,
        [idSchema, draftId],
        (draft) => ({ op: 'discard-draft', projectId, id, draftId: draft }),
        v.literal(true)
      ),
    close: () => call({ op: 'close' }, v.literal(true))
  }
}
