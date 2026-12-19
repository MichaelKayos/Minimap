/**
 * Wissensquellen je Fenster (M15, Ticket 63; D07, D12, D14, D22, D33, D54, ADR 0029). Die Session
 * gehört zum Projekt des Fensters; ihre Quellen können anderen Projekten gehören. Instanz, Agent und
 * Konto bestimmt der Hauptprozess aus der nativen Bindung. Nachgeladen wird erst mit dem nächsten
 * ausdrücklich gesendeten Auftrag (`sourceGate`): Im selben Schritt, der ihn zusammensetzt, prüft der
 * Bestand jede bestätigte Auswahl neu und legt nur bei, was dieser Agent heute lesen darf. Erst die
 * Antwort des Anbieters belegt die Fassung als verwendet.
 */
import { randomUUID } from 'node:crypto'
import type { NativeDraft } from '../../shared/contract/native'
import { messages } from '../../shared/i18n/current'
import type { AgentRecipient } from '../../shared/work-contexts/access'
import type { WorkContextAccess, WorkContextRevision } from '../../shared/work-contexts/model'
import {
  sourceAttachment,
  sourceText,
  type SourceChoice,
  type SourcePreview,
  type SourceSelection,
  type SourcesView
} from '../../shared/work-contexts/sources'
import type { Reservation } from '../ports/work-context-sources'
import type { WorkContextStore } from '../ports/work-context-store'
import {
  inProjectOf,
  projectGate,
  unchanged,
  recipientOf,
  gateRefusal,
  settledAs,
  MAX_ATTACHMENTS,
  type Announce,
  type ContextGate,
  type Identity,
  type Settle
} from './sessions'

type Access<T> = Promise<WorkContextAccess<T>>
type Refusal = Exclude<WorkContextAccess<never>, { value: never }>
type ProjectOf = (environment: string) => Promise<{ projectId: string } | Refusal>

export interface WorkContextSources {
  sources(environment: string, session: string): Access<SourcesView>
  sourcePreview(environment: string, session: string, contextId: string): Access<SourcePreview>
  linkSource(environment: string, session: string, contextId: string): Access<true>
  chooseSource(environment: string, session: string, contextId: string, choice: SourceChoice): Access<true>
  unlinkSource(environment: string, session: string, contextId: string): Access<true>
  revokeSource(environment: string, session: string, contextId: string): Access<true>
  /** Bestätigt die gesehene Auswahl für genau diese Session und Identität. */
  prepareSource(environment: string, contextId: string, session: Identity, selection: SourceSelection): Access<true>
  /** Legt bestätigte Quellen dem nächsten gesendeten Auftrag bei (Anschluss an den Versand aus 58). */
  sourceGate: ContextGate
  /**
   * Eine Quelle der Session, gelesen als dieser Agent (Werkzeuge, Ticket 66): die feste Fassung, bei
   * dynamischer Wahl `revision` oder die heutige, und nur die Abschnitte, die der Nutzer zum Nachladen
   * bestätigt hat. Die Prüfung im Bestand entscheidet mit den heutigen Rechten.
   */
  loadSource(
    environment: string,
    recipient: AgentRecipient,
    contextId: string,
    revision?: number
  ): Access<WorkContextRevision>
}

/** Die Quellen als Anhänge; Dateiverweise bleiben Text, Dateien des Quellprojekts liest niemand. */
function attach(
  draft: NativeDraft,
  items: Extract<Reservation, { kind: 'reserved' }>['items']
): NativeDraft | undefined {
  const words = messages()
  const added = items.map((item) => ({
    name: sourceAttachment(item.contextId),
    text: sourceText(item.title, item.project, item.revision, item.sections, {
      kinds: words.workContextStructure.kinds,
      readOnly: words.workContextSources.readOnlyFrom
    })
  }))
  const attachments = [...(draft.attachments ?? []), ...added]
  if (attachments.length > MAX_ATTACHMENTS) return undefined
  const references = [...draft.references, ...added.map(({ name }) => ({ kind: 'attachment' as const, name }))]
  return { ...draft, attachments, references }
}

function gate(store: WorkContextStore, projectOf: ProjectOf, announce: Announce): ContextGate {
  return projectGate(projectOf, async ({ projectId, recipient }, draft) => {
    const reserved = await store.reserveSources(projectId, recipient, draft.commandId)
    if (!('value' in reserved)) return { reason: gateRefusal(reserved) }
    if (reserved.value.kind !== 'reserved') return unchanged(draft)
    const { items } = reserved.value
    const settle: Settle = async (reply, handedOver) => {
      await store.settleSources(projectId, recipient.session, draft.commandId, settledAs(reply, handedOver))
      announce({ area: 'sources', session: recipient.session, contexts: items.map((source) => source.contextId) })
    }
    const next = attach(draft, items)
    if (!next) {
      await settle({ reason: 'invalid' })
      return { reason: 'invalid' }
    }
    return {
      draft: next,
      // Ein Widerruf zwischen Prüfung und Übergabe wirkt sofort.
      allowed: async () => {
        const at = Date.now()
        const checks = await Promise.all(
          items.map((source) => store.check(source.projectId, source.contextId, { recipient, at }, 'read'))
        )
        return checks.every((reply) => 'value' in reply)
      },
      settle
    }
  })
}

export function knowledgeSourceMethods(
  store: WorkContextStore,
  projectOf: ProjectOf,
  announce: Announce = () => undefined
): WorkContextSources {
  const inProject = inProjectOf(projectOf)
  return {
    sources: (environment, session) => inProject(environment, (projectId) => store.sources(projectId, session)),
    sourcePreview: (environment, session, contextId) =>
      inProject(environment, (projectId) => store.sourcePreview(projectId, session, contextId)),
    linkSource: (environment, session, contextId) =>
      inProject(environment, (projectId) => store.linkSource(projectId, session, contextId)),
    chooseSource: (environment, session, contextId, choice) =>
      inProject(environment, (projectId) => store.chooseSource(projectId, session, contextId, choice)),
    unlinkSource: (environment, session, contextId) =>
      inProject(environment, (projectId) => store.unlinkSource(projectId, session, contextId)),
    revokeSource: (environment, session, contextId) =>
      inProject(environment, (projectId) => store.revokeSource(projectId, session, contextId)),
    prepareSource: (environment, contextId, session, selection) =>
      inProject(environment, (projectId) => store.prepareSource(projectId, contextId, recipientOf(session), selection)),
    sourceGate: gate(store, projectOf, announce),
    // Maßgeblich ist die bestätigte Fassung, auch bei dynamischer Wahl; der Bestand belegt die Verwendung.
    loadSource: (environment, recipient, contextId, revision) =>
      inProject(environment, async (projectId) => {
        const used = await store.useSource(projectId, contextId, recipient, randomUUID(), revision)
        if (!('value' in used)) return used
        announce({ area: 'sources', session: recipient.session, contexts: [contextId] })
        const { projectId: owner, revision: at, sections } = used.value
        const read = await store.revision(owner, contextId, at, { recipient, at: Date.now() })
        if (!('value' in read)) return read
        const keys = new Set(sections.map((section) => section.section))
        return { value: { ...read.value, entries: read.value.entries.filter((e) => keys.has(e.section)) } }
      })
  }
}
