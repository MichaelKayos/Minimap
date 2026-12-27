/**
 * Arbeitsstände je Fenster (Ticket 49): Der Ordner des Fensters wird bei jeder Anfrage
 * einem Projekt zugeordnet; gelesen und geschrieben wird nur in diesem Projekt. Ein Stand
 * eines anderen Projekts gilt als nicht vorhanden. Nichts wird in den Ordner geschrieben.
 *
 * Seit Ticket 51 nennt jeder Zugriff seinen Empfänger (`as`): der Nutzer im Fenster, ein vom
 * Hauptprozess bestätigter Agent oder eine ungeklärte Identität. Der Bestand prüft ihn zentral mit
 * den heutigen Rechten in derselben Transaktion wie die Wirkung (ADR 0029, D28). Rechte und
 * Freigaben ändert nur der Nutzer.
 *
 * Ticket 57: Lebenszyklus, Verknüpfungen und manuelle Wiederverknüpfung ändert ebenfalls nur der
 * Nutzer. Verknüpfte Dateien liest der Dienst in der Arbeitskopie des Fensters und kennzeichnet,
 * was sich seit dem Verknüpfen änderte oder fehlt.
 */
import type { Disposable } from '../ports/disposable'
import type {
  AccessPurpose,
  AccessState,
  Grant,
  NewGrant,
  Recipient,
  SectionRight
} from '../../shared/work-contexts/access'
import type { HistoryItem, WorkContextDraftState } from '../../shared/work-contexts/entries'
import type { WorkContextLink } from '../../shared/work-contexts/links'
import type {
  WorkContext,
  WorkContextAccess,
  WorkContextRevision,
  WorkContextSummary
} from '../../shared/work-contexts/model'
import type {
  DraftInput,
  NewWorkContext,
  StoreReply,
  WorkContextChange,
  WorkContextStore
} from '../ports/work-context-store'
import type { SectionChange, SectionLayout } from '../../shared/work-contexts/structure'
import type { LifecycleAction } from '../../shared/work-contexts/lifecycle'
import type { LinkView, NewLink } from '../../shared/work-contexts/links'
import type { RelinkChoices, RelinkTarget } from '../../shared/work-contexts/relink'
import type { CheckoutFacts } from '../../shared/work-contexts/binding'
import type { RestoreInput } from '../ports/work-context-history'
import type { Comparison, Milestone } from '../../shared/work-contexts/history'
import { checkoutFacts, type FactFiles } from './checkout-facts'
import { statusOf, versionOf, type LinkFiles } from './link-files'
import { assignmentMethods, type WorkContextAssignments } from './assignments'
import { suggestionMethods, type WorkContextSuggestions } from './suggestions'
import type { ContributionInput, ContributionOutcome } from '../../shared/work-contexts/suggestions'
import {
  chainGates,
  contextGate,
  projectMethod,
  sessionLinkMethods,
  type ContextGate,
  type SettledChange,
  type WorkContextSessions
} from './sessions'
import { knowledgeSourceMethods, type WorkContextSources } from './sources'
import { derivationAccess, derivationMethods, type DerivationAccess, type WorkContextDerivations } from './derivations'
import { eventMethods, type WorkContextEventApi } from './events'
import { continuationMethods, type WorkContextContinuations } from './continuations'
import { exchangeMethods, type ExchangeFiles, type WorkContextExchange } from './exchange'
import { importMethods, type WorkContextImport } from './exchange-import'
import { createExchangeQueue } from './exchange-queue'
import { deletionMethods, type WorkContextDeletion } from './deletion'

type Access<T> = Promise<WorkContextAccess<T>>
type Refusal = Exclude<WorkContextAccess<never>, { value: never }>
type Effect = Extract<Awaited<ReturnType<WorkContextStore['check']>>, { value: unknown }>['value']

/** Was ein Empfänger mit den Ständen eines Ordners tun kann; jede Anfrage geht durch die Prüfung. */
interface WorkContextView extends DerivationAccess {
  list(environment: string): Access<WorkContextSummary[]>
  create(environment: string, draft: NewWorkContext): Access<WorkContext>
  read(environment: string, id: string): Access<WorkContext>
  revision(environment: string, id: string, revision: number): Access<WorkContextRevision>
  history(environment: string, id: string): Access<HistoryItem[]>
  /** Ein Agent schreibt mit seiner eigenen Herkunft; die mitgegebene gilt nur für den Nutzer. */
  update(environment: string, id: string, change: WorkContextChange): Access<WorkContext>
  drafts(environment: string, id: string): Access<WorkContextDraftState[]>
  saveDraft(environment: string, id: string, draft: DraftInput): Access<WorkContextDraftState>
  discardDraft(environment: string, id: string, draftId: string): Access<true>
  /** Versionen (Ticket 56): Meilensteine benennt nur der Nutzer; Wiederherstellen ist eine Änderung. */
  milestones(environment: string, id: string): Access<Milestone[]>
  mark(environment: string, id: string, revision: number, name: string): Access<Milestone[]>
  compare(environment: string, id: string, from: number, to: number): Access<Comparison>
  restore(environment: string, id: string, input: RestoreInput): Access<WorkContext>
  /** Die Entscheidung für Suche, Vergleich, Meilenstein oder Export, unmittelbar vor der Wirkung. */
  check(environment: string, id: string, purpose: AccessPurpose, section?: string): Access<Effect>
  /**
   * Ein Beitrag eines bestätigten Agenten (Ticket 61): je Änderung direkt oder als offener Vorschlag,
   * wie die heutigen Rechte es zulassen. Der Nutzer schreibt über `update`.
   */
  contribute(environment: string, id: string, input: ContributionInput): Access<ContributionOutcome>
}

/**
 * Zuordnung von Ständen und Arbeitskopien (Ticket 75) kommt aus `assignments.ts`, Sessions (58) aus
 * `sessions.ts`, Vorschläge (61) aus `suggestions.ts`, Wissensquellen (63) aus `sources.ts`, technische
 * Ereignisse (62) aus `events.ts`.
 */
export interface WorkContexts
  extends
    WorkContextAssignments,
    WorkContextSessions,
    WorkContextSuggestions,
    WorkContextSources,
    WorkContextDerivations,
    WorkContextEventApi,
    WorkContextContinuations,
    WorkContextExchange,
    WorkContextImport,
    WorkContextDeletion {
  /** Prüft und baut Grundkontext (Ticket 58) und bestätigte Übergabe (Ticket 70) beim Versand eines Auftrags. */
  gate: ContextGate
  /** Nach jeder Abrechnung eines Versands (58, 63, 70), damit offene Fenster neu laden. */
  onSettled(listener: (change: SettledChange) => void): Disposable
  /** Der Zugang für genau diesen Empfänger; ohne ihn gibt es keinen. */
  as(recipient: Recipient): WorkContextView
  /** Abschnittsrechte und Freigaben eines Stands; nur für den Nutzer. */
  access(environment: string, id: string): Access<AccessState>
  setSectionRight(environment: string, id: string, right: SectionRight): Access<AccessState>
  grant(environment: string, id: string, grant: NewGrant): Access<Grant>
  revoke(environment: string, id: string, grantId: string): Access<Grant>
  /** Struktur der Abschnitte (Ticket 54); nur für den Nutzer, Inhalt und Rechte bleiben unberührt. */
  structure(environment: string, id: string): Access<SectionLayout[]>
  setSection(environment: string, id: string, change: SectionChange): Access<SectionLayout[]>
  moveSection(environment: string, id: string, section: string, position: number): Access<SectionLayout[]>
  addSection(environment: string, id: string, name: string): Access<SectionLayout[]>
  /** Das Archiv, nur für sich durchsuchbar (Ticket 57); die übrigen liefert `list`. */
  projectId(environment: string): Access<string>
  archive(environment: string): Access<WorkContextSummary[]>
  /** Wechselt den Zustand; nur der Nutzer, ohne neue Revision. */
  setState(environment: string, id: string, action: LifecycleAction): Access<WorkContext>
  /** Die Verknüpfungen mit ihrem Zustand in der Arbeitskopie des Fensters. */
  links(environment: string, id: string): Access<LinkView[]>
  /** Verknüpft mit der heute gelesenen Fassung; eine fehlende Datei ergibt `not-found`. */
  link(environment: string, id: string, link: NewLink): Access<LinkView>
  unlink(environment: string, id: string, linkId: string): Access<true>
  /** Übernimmt die heutige Fassung in dieser Arbeitskopie. */
  confirmLink(environment: string, id: string, linkId: string): Access<LinkView>
  /** Die Projekte zur Wahl für einen unklaren Ordner. */
  relinkChoices(environment: string): Access<RelinkChoices>
  /** Bindet den unklaren Ordner an das gewählte Projekt; nie automatisch. */
  relink(environment: string, target: RelinkTarget): Access<true>
  /** Schließt den Bestand beim Beenden der App. */
  dispose(): void
}

const userOnly = { reason: 'denied', cause: 'user-only' } as const

type Bound = { projectId: string; checkoutId: string; facts: Exclude<CheckoutFacts, { kind: 'unreadable' }> }

export function createWorkContexts(
  store: WorkContextStore,
  files: FactFiles & LinkFiles,
  now: () => number = Date.now,
  /** Dateien der Arbeitskopien für den Export (Ticket 67); ohne sie ist er nicht verfügbar. */
  exchangeFiles?: ExchangeFiles,
  /** Profil, Nutzerdaten und Protokolle: Pfade darin gehen nie in eine Datei (Ticket 67.2). */
  internalPaths: readonly string[] = []
): WorkContexts {
  // Export und Import einer Datei laufen nacheinander, über alle Fenster (S-69).
  const exchangeQueue = createExchangeQueue()
  /** Das Projekt des Ordners mit Arbeitskopie und Fakten, oder warum es keines gibt. */
  async function projectOf(environment: string): Promise<Bound | Refusal> {
    const facts = await checkoutFacts(environment, files)
    if (!facts) return { reason: 'unavailable' }
    const bound = await store.bind(facts)
    if ('reason' in bound) return bound
    if (bound.value.kind !== 'bound') return { reason: 'relink', cause: bound.value.cause }
    return facts.kind === 'unreadable' ? { reason: 'relink', cause: 'unreadable' } : { ...bound.value, facts }
  }
  const inProject = projectMethod(projectOf)
  /** Entwürfe und Anlegen bleiben beim Nutzer; ein anderer Empfänger erhält den Grund. */
  function ownerOnly<A extends unknown[], T>(
    recipient: Recipient,
    work: (projectId: string, ...args: A) => Promise<StoreReply<T>>
  ) {
    return recipient.kind === 'user' ? inProject(work) : async (): Access<T> => userOnly
  }
  function view(recipient: Recipient): WorkContextView {
    /** Der Zeitpunkt gilt je Anfrage: Erst unmittelbar vor der Wirkung wird geprüft. */
    const as = () => ({ recipient, at: now() })
    const author = <C extends Pick<WorkContextChange, 'provenance'>>(change: C): C =>
      recipient.kind === 'agent'
        ? { ...change, provenance: { origin: 'agent', author: recipient.agent, sourceSession: recipient.session } }
        : change
    return {
      list: inProject((projectId) => store.list(projectId, as())),
      create: ownerOnly(recipient, (projectId, draft: NewWorkContext) => store.create(projectId, draft)),
      read: inProject((projectId, id: string) => store.read(projectId, id, as())),
      revision: inProject((projectId, id: string, revision: number) => store.revision(projectId, id, revision, as())),
      history: inProject((projectId, id: string) => store.history(projectId, id, as())),
      update: inProject((projectId, id: string, change: WorkContextChange) =>
        store.update(projectId, id, author(change), as())
      ),
      drafts: ownerOnly(recipient, (projectId, id: string) => store.drafts(projectId, id)),
      saveDraft: ownerOnly(recipient, (projectId, id: string, draft: DraftInput) =>
        store.saveDraft(projectId, id, draft)
      ),
      discardDraft: ownerOnly(recipient, (projectId, id: string, draftId: string) =>
        store.discardDraft(projectId, id, draftId)
      ),
      milestones: inProject((projectId, id: string) => store.milestones(projectId, id, as())),
      mark: ownerOnly(recipient, (projectId, id: string, revision: number, name: string) =>
        store.mark(projectId, id, revision, name, as())
      ),
      compare: inProject((projectId, id: string, from: number, to: number) =>
        store.compare(projectId, id, from, to, as())
      ),
      restore: inProject((projectId, id: string, input: RestoreInput) =>
        store.restore(projectId, id, author(input), as())
      ),
      check: inProject((projectId, id: string, purpose: AccessPurpose, section?: string) =>
        store.check(projectId, id, as(), purpose, section)
      ),
      contribute: inProject((projectId, id: string, input: ContributionInput) =>
        store.contribute(projectId, id, input, as())
      ),
      // Ableitungen (Ticket 64): ein Agent erstellt nie neu, nur der Nutzer ersetzt.
      ...derivationAccess(store, projectOf, recipient, now)
    }
  }
  const links = linkMethods(store, files, projectOf)
  const sessions = sessionLinkMethods(store, projectOf)
  const events = eventMethods(store, files, projectOf, now)
  const settledListeners = new Set<(change: SettledChange) => void>()
  const announce = (change: SettledChange) => {
    for (const listener of settledListeners) listener(change)
  }
  const continuations = continuationMethods(store, projectOf, now, announce)
  return {
    as: view,
    ...links,
    ...assignmentMethods(store, files, projectOf),
    ...suggestionMethods(store, projectOf),
    ...sessions,
    ...events,
    // Ein Sessionwechsel prüft den bisherigen Stand mit derselben Regel wie die Automatik (Ticket 62).
    attachSession: (environment, id, session, attached, origin) =>
      events.switching(environment, session.sessionId, id, () =>
        sessions.attachSession(environment, id, session, attached, origin)
      ),
    detachSession: (environment, session) =>
      events.switching(environment, session, undefined, () => sessions.detachSession(environment, session)),
    ...knowledgeSourceMethods(store, projectOf, announce),
    ...derivationMethods(store, projectOf, now),
    ...exchangeMethods(store, files, exchangeFiles, projectOf, now, exchangeQueue, internalPaths),
    ...importMethods(store, files, exchangeFiles, projectOf, now, exchangeQueue, internalPaths),
    ...deletionMethods(store, projectOf, exchangeFiles),
    // Fortsetzung in einem neuen Chat (Ticket 70): eigene Ableitung, eigene Prüfung beim Versand,
    // verkettet hinter dem Grundkontext (58), damit `routeNative` keinen weiteren Anschluss braucht.
    ...continuations,
    gate: chainGates([contextGate(store, projectOf, announce), continuations.continuationGate]),
    onSettled(listener) {
      settledListeners.add(listener)
      return { dispose: () => void settledListeners.delete(listener) }
    },
    projectId: inProject(async (projectId) => ({ value: projectId })),
    archive: inProject((projectId) => store.list(projectId, undefined, true)),
    setState: inProject((projectId, id: string, action: LifecycleAction) => store.setState(projectId, id, action)),
    access: inProject((projectId, id: string) => store.access(projectId, id)),
    setSectionRight: inProject((projectId, id: string, right: SectionRight) =>
      store.setSectionRight(projectId, id, right)
    ),
    grant: inProject((projectId, id: string, grant: NewGrant) => store.grant(projectId, id, grant)),
    revoke: inProject((projectId, id: string, grantId: string) => store.revoke(projectId, id, grantId)),
    structure: inProject((projectId, id: string) => store.structure(projectId, id)),
    setSection: inProject((projectId, id: string, change: SectionChange) => store.setSection(projectId, id, change)),
    moveSection: inProject((projectId, id: string, section: string, position: number) =>
      store.moveSection(projectId, id, section, position)
    ),
    addSection: inProject((projectId, id: string, name: string) => store.addSection(projectId, id, name)),
    dispose: () => void store.close()
  }
}

type Links = Pick<WorkContexts, 'links' | 'link' | 'unlink' | 'confirmLink' | 'relinkChoices' | 'relink'>

/** Verknüpfungen und Wiederverknüpfung: Fassungen aus der Arbeitskopie des Fensters. */
function linkMethods(
  store: WorkContextStore,
  files: FactFiles & LinkFiles,
  projectOf: (environment: string) => Promise<Bound | Refusal>
): Links {
  async function bound<T>(environment: string, work: (project: Bound) => Promise<WorkContextAccess<T>>): Access<T> {
    const project = await projectOf(environment)
    return 'reason' in project ? project : work(project)
  }
  const view = async (project: Bound, link: WorkContextLink): Promise<LinkView> => ({
    ...link,
    status: await statusOf(project.facts, link, files),
    here: link.checkout === project.checkoutId
  })
  const shown = async (project: Bound, reply: StoreReply<WorkContextLink>): Access<LinkView> =>
    'value' in reply ? { value: await view(project, reply.value) } : reply
  /** Der Ordner, wie er heute ist; nur ein unklarer lässt sich verknüpfen. */
  async function unclear<T>(environment: string, work: (facts: CheckoutFacts) => Promise<StoreReply<T>>): Access<T> {
    const facts = await checkoutFacts(environment, files)
    return facts ? work(facts) : { reason: 'unavailable' }
  }
  return {
    links: (environment, id) =>
      bound(environment, async (project) => {
        const reply = await store.links(project.projectId, id)
        if (!('value' in reply)) return reply
        return { value: await Promise.all(reply.value.map((link) => view(project, link))) }
      }),
    link: (environment, id, link) =>
      bound(environment, async (project) => {
        const version = await versionOf(project.facts, link.kind, link.ref, files)
        if (version === undefined) return { reason: 'not-found' }
        // Ein Branch hat keine Fassung; seinen Namen trägt schon der Verweis.
        const seen = link.kind === 'branch' || version === null ? {} : { version }
        return shown(
          project,
          await store.link(project.projectId, id, { ...link, checkout: project.checkoutId, ...seen })
        )
      }),
    unlink: (environment, id, linkId) => bound(environment, (project) => store.unlink(project.projectId, id, linkId)),
    confirmLink: (environment, id, linkId) =>
      bound(environment, async (project) => {
        const stored = await store.links(project.projectId, id)
        if (!('value' in stored)) return stored
        const link = stored.value.find((item) => item.id === linkId)
        if (!link) return { reason: 'not-found' }
        const version = await versionOf(project.facts, link.kind, link.ref, files)
        if (version === undefined) return { reason: 'not-found' }
        const seen = { checkout: project.checkoutId, ...(version !== null && link.kind !== 'branch' && { version }) }
        return shown(project, await store.confirmLink(project.projectId, id, linkId, seen))
      }),
    relinkChoices: (environment) => unclear(environment, (facts) => store.projects(facts)),
    relink: (environment, target) =>
      unclear(environment, async (facts) => {
        const reply = await store.relink(facts, target)
        return 'value' in reply ? { value: true as const } : reply
      })
  }
}
