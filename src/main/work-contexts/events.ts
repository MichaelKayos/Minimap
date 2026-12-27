/**
 * Technische Ereignisse je Fenster (M15, Ticket 62; D08, D09, D32, ADR 0027). Die Erfassung hört
 * die Ereignisse nativer Sessions mit, ohne auf sie zu warten und ohne Anbieter: Sie hat keinen Zugang
 * zu einem Modell und startet deshalb nie einen Auftrag. Was zu Fakten führen kann (`factual`), geht
 * der Reihe nach in den Bestand; dort ordnet eine Transaktion es dem Stand zu, der zu Beginn des
 * Laufs Schreibziel war, und behandelt es nach der einen Regel (`routeFact`).
 *
 * Dieselbe Regel gilt für „Arbeitsstand aktualisieren“ (der Commit an `HEAD` der Arbeitskopie des
 * Fensters, dem gewählten Stand zugeordnet), für Minimaps eigene Commits an einer Session und für
 * die Rückkehr aus der Pause. Ein Sessionwechsel oder eine Verdichtung ändert keine Zuordnung:
 * Was ein Lauf meldet, gehört zum Stand seines Beginns.
 *
 * Ticketstatus, Blocker und Featureabschluss kommen aus dem Stand, den das Board ohnehin liest
 * (`boardFacts`): bei „Arbeitsstand aktualisieren“ und bei jedem neuen Stand des Boards
 * (`boardChanged`). Die CI kommt aus Minimaps Rückmeldung zum Pull Request und aus einem einzelnen
 * `gh pr checks` des Agenten (`ci-facts.ts`), die Sessionbindung aus dem Wechsel des Schreibziels
 * (`bindingFacts`). Es gibt keine eigene Abfrage.
 */
import { messages } from '../../shared/i18n/current'
import {
  factKey,
  factText,
  type ClosingDecision,
  type ContextFacts,
  type FactInput,
  type HeldDecision
} from '../../shared/work-contexts/events'
import type { WorkContext, WorkContextAccess } from '../../shared/work-contexts/model'
import { factual, nativeFacts, type FactDraft, type NativeHappening } from '../../shared/work-contexts/native-facts'
import type { CompactionDone } from '../../shared/sessions/native-compaction'
import { boardFacts } from '../../shared/work-contexts/board-facts'
import { bindingFacts } from '../../shared/work-contexts/binding-facts'
import { feedbackFacts } from '../../shared/work-contexts/ci-facts'
import type { WorkflowSnapshot } from '../../shared/workflow/model'
import type { Disposable } from '../ports/disposable'
import type { FactPlace } from '../ports/work-context-events'
import type { StoreReply, WorkContextStore } from '../ports/work-context-store'
import type { FactFiles } from './checkout-facts'
import { readHeadCommit } from './head-commit'

type Access<T> = Promise<WorkContextAccess<T>>
type Refusal = Exclude<WorkContextAccess<never>, { value: never }>
type Bound = { projectId: string; checkoutId: string; facts: { path: string } }
type ProjectOf = (folder: string) => Promise<Bound | Refusal>

/** Eine native Session, wie die Erfassung sie sieht: Ordner des Fensters und Arbeitsordner. */
interface ObservedSession {
  environment: string
  cwd: string
}

/** Ein Stand hat neue Fakten; mit `revision`, wenn sich sein Inhalt änderte. */
interface FactChange {
  id: string
  revision?: number | undefined
}

export interface WorkContextEventApi {
  /** Hört ein Ereignis oder einen Commit aus Minimaps Git-Aktion mit; kehrt sofort zurück. */
  observe(session: ObservedSession, happening: NativeHappening): void
  /** Wartet, bis alles Mitgehörte erfasst ist. */
  settled(): Promise<void>
  onFacts(listener: (change: FactChange) => void): Disposable
  facts(environment: string, id: string): Access<ContextFacts>
  /** „Arbeitsstand aktualisieren“ mit dem Stand des Boards, falls es einen gibt: wie viele Fakten neu hinzukamen. */
  refresh(environment: string, id: string, board?: BoardFacts): Access<{ added: number }>
  /** Ein neuer Stand des Boards der Umgebung; kehrt sofort zurück, erfasst der Reihe nach. */
  boardChanged(environment: string, board: BoardFacts): void
  /** Wechselt die Session (`work`) und prüft danach den bisherigen Stand; `next` ist das neue Ziel. */
  switching<T>(environment: string, session: string, next: string | undefined, work: () => Access<T>): Access<T>
  /** Fortsetzen mit Übernahme oder Verwerfen des Vorgemerkten. */
  settleHeld(environment: string, id: string, decision: HeldDecision): Access<WorkContext>
  answerClosing(environment: string, id: string, cause: string, decision: ClosingDecision): Access<WorkContext>
}

/** Was die Erfassung vom Stand des Boards braucht. */
export type BoardFacts = Pick<WorkflowSnapshot, 'features' | 'tickets' | 'doneInMain'>

const words = () => messages().workContextEvents
const withText = (draft: FactDraft): FactInput => ({ ...draft, text: factText(draft, words()) })

export function eventMethods(
  store: WorkContextStore,
  files: Pick<FactFiles, 'kind' | 'readText'>,
  projectOf: ProjectOf,
  now: () => number
): WorkContextEventApi {
  const listeners = new Set<(change: FactChange) => void>()
  let tail: Promise<unknown> = Promise.resolve()
  const notify = (change: FactChange) => {
    for (const listener of listeners) listener(change)
  }
  /** Der Reihe nach: Ein Lauf wird vor seinen Fakten festgehalten. */
  function enqueue(work: () => Promise<unknown>) {
    tail = tail.then(work).catch(() => undefined)
  }
  async function record(projectId: string, fact: FactInput, place: FactPlace): Promise<boolean> {
    const reply = await store.recordFact(projectId, fact, place)
    if (!('value' in reply) || reply.value.kind !== 'recorded') return false
    notify({ id: reply.value.contextId, revision: reply.value.revision })
    return true
  }
  /** Was während des Wartens dazukommt, gehört noch dazu. */
  async function settled() {
    for (let seen: unknown; seen !== tail;) {
      seen = tail
      await tail
    }
  }
  async function bound<T>(environment: string, work: (project: Bound) => Promise<StoreReply<T>>): Access<T> {
    const project = await projectOf(environment)
    return 'reason' in project ? project : work(project)
  }
  /** Nach einer Wirkung am Stand erfahren die Fenster es wie bei einem neuen Fakt. */
  const announced = async (id: string, reply: StoreReply<WorkContext>) => {
    if ('value' in reply) notify({ id, revision: reply.value.revision })
    return reply
  }
  /** Fakten aus Minimaps Git-Aktion (Commit, Rückmeldung); sie gehören zum heutigen Schreibziel der Session. */
  function fromGitAction(session: ObservedSession, drafts: (at: number) => FactDraft[]) {
    const at = now()
    enqueue(async () => {
      const project = await projectOf(session.cwd)
      if ('reason' in project) return
      for (const draft of drafts(at))
        await record(project.projectId, withText(draft), { checkoutId: project.checkoutId })
    })
  }
  const commit =
    (sessionId: string, hash: string) =>
    (at: number): FactDraft[] => [
      {
        key: factKey(sessionId, 'commit', hash),
        kind: 'commit',
        subject: hash,
        source: 'minimap',
        session: sessionId,
        at
      }
    ]
  /**
   * Eine abgeschlossene Verdichtung (Ticket 71): als Fakt beim Stand ihres Laufs, sonst beim heutigen
   * Schreibziel der Session; danach wird dieser bisherige Stand nach derselben Regel wie „Arbeitsstand
   * aktualisieren“ geprüft. Was der Anbieter zusammenfasste, kommt nie in den Inhalt.
   */
  function compaction(session: ObservedSession, done: CompactionDone) {
    const at = now()
    enqueue(async () => {
      const project = await projectOf(session.cwd)
      if ('reason' in project) return
      const draft: FactDraft = {
        key: factKey(done.sessionId, 'compaction', done.compactionId),
        kind: 'compaction',
        outcome: 'completed',
        subject: '',
        source: done.trigger === 'requested' ? 'minimap' : 'provider',
        session: done.sessionId,
        ...(done.runId !== undefined && { runId: done.runId }),
        at
      }
      const reply = await store.recordFact(project.projectId, withText(draft), { checkoutId: project.checkoutId })
      if (!('value' in reply) || reply.value.kind !== 'recorded') return
      const { contextId } = reply.value
      notify({ id: contextId, revision: reply.value.revision })
      await recordAll(project, contextId, await headFact(project, contextId))
    })
  }
  /** Der Commit an `HEAD` der Arbeitskopie, falls lesbar. */
  async function headFact(project: Bound, id: string): Promise<FactDraft[]> {
    const head = await readHeadCommit(project.facts.path, files)
    if (!head) return []
    const subject = head.branch ? `${head.hash.slice(0, 12)} · ${head.branch}` : head.hash.slice(0, 12)
    return [{ key: factKey(id, 'commit', head.hash), kind: 'commit', subject, source: 'git', at: now() }]
  }
  /** Die Board-Fakten eines Stands aus seinen Verknüpfungen; ohne Board oder Verknüpfung keine. */
  async function fromBoard(project: Bound, id: string, board: BoardFacts | undefined): Promise<FactDraft[]> {
    if (!board) return []
    const links = await store.links(project.projectId, id)
    return 'value' in links ? boardFacts(id, links.value, board, now()) : []
  }
  async function recordAll(project: Bound, id: string, drafts: readonly FactDraft[]): Promise<number> {
    let added = 0
    for (const draft of drafts)
      if (await record(project.projectId, withText(draft), { contextId: id, checkoutId: project.checkoutId })) added++
    return added
  }
  async function refresh(environment: string, id: string, board?: BoardFacts): Access<{ added: number }> {
    await settled()
    return bound(environment, async (project) => {
      const known = await store.facts(project.projectId, id)
      if (!('value' in known)) return known
      const drafts = [...(await headFact(project, id)), ...(await fromBoard(project, id, board))]
      return { value: { added: await recordAll(project, id, drafts) } }
    })
  }
  /** Je Umgebung zählt nur der neueste Stand des Boards; was schon wartet, wird ersetzt. */
  const boards = new Map<string, BoardFacts>()
  function boardChanged(environment: string, board: BoardFacts) {
    const waiting = boards.has(environment)
    boards.set(environment, board)
    if (waiting) return
    enqueue(async () => {
      const latest = boards.get(environment)
      boards.delete(environment)
      const project = await projectOf(environment)
      if (!latest || 'reason' in project) return
      const contexts = await store.list(project.projectId)
      if (!('value' in contexts)) return
      for (const context of contexts.value)
        if (context.links) await recordAll(project, context.id, await fromBoard(project, context.id, latest))
    })
  }
  /** Das heutige Schreibziel der Session, falls sie eines hat. */
  async function targetOf(environment: string, session: string): Promise<string | undefined> {
    const links = await bound(environment, (project) => store.sessionLinks(project.projectId))
    return 'value' in links
      ? links.value.links.find((link) => link.session === session && link.role === 'target')?.contextId
      : undefined
  }
  /**
   * Ein Sessionwechsel: Erst wird alles Mitgehörte erfasst (es gehört zum bisherigen Stand), dann
   * gewechselt, dann der bisherige Stand mit derselben Regel wie „Arbeitsstand aktualisieren“ geprüft.
   */
  async function switching<T>(environment: string, session: string, next: string | undefined, work: () => Access<T>) {
    await settled()
    const prior = await targetOf(environment, session)
    const reply = await work()
    if (!('value' in reply) || prior === next) return reply
    await bindingChanged(environment, session, prior, next)
    if (prior) await refresh(environment, prior)
    return reply
  }
  /** Die Sessionbindung nach einem Wechsel, mit dem Zeitpunkt, den der Bestand an der Zeile hält (62.1). */
  async function bindingChanged(environment: string, session: string, prior?: string, next?: string) {
    await bound(environment, async (project) => {
      const links = await store.sessionLinks(project.projectId)
      if (!('value' in links)) return links
      for (const { contextId, draft } of bindingFacts(links.value.links, session, { prior, next }, words().bindings))
        await recordAll(project, contextId, [draft])
      return { value: true }
    })
  }
  return {
    observe(session, event) {
      if (event.kind === 'git-commit') return fromGitAction(session, commit(event.sessionId, event.hash))
      if (event.kind === 'git-feedback') return fromGitAction(session, (at) => feedbackFacts(event, at))
      if (event.kind === 'compaction') return compaction(session, event)
      if (!factual(event)) return
      const at = now()
      enqueue(async () => {
        const project = await projectOf(session.cwd)
        if ('reason' in project) return
        if (event.kind === 'started') {
          await store.noteRun(project.projectId, event.sessionId, event.runId)
          return
        }
        for (const draft of nativeFacts(event, at))
          await record(project.projectId, withText(draft), { checkoutId: project.checkoutId })
      })
    },
    settled,
    onFacts(listener) {
      listeners.add(listener)
      return { dispose: () => void listeners.delete(listener) }
    },
    facts: (environment, id) => bound(environment, (project) => store.facts(project.projectId, id)),
    refresh,
    boardChanged,
    switching,
    settleHeld: (environment, id, decision) =>
      bound(environment, async (project) => announced(id, await store.settleHeld(project.projectId, id, decision))),
    answerClosing: (environment, id, cause, decision) =>
      bound(environment, async (project) =>
        announced(id, await store.answerClosing(project.projectId, id, cause, decision))
      )
  }
}
