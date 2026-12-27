/**
 * Sessions und Grundkontext je Fenster (M15, Ticket 58; D12, D22, D47, D54, ADR 0029). Die
 * Oberfläche nennt nur Session, Stand und die bestätigte Fassung; Instanz und Konto liest der
 * Hauptprozess aus der nativen Bindung. Den Grundkontext baut erst der Versand (`contextGate`): im
 * selben Schritt, der den Auftrag zusammensetzt, prüft der Bestand Zustand, Fassung, Prüfsumme,
 * Identität und Freigabe neu und liefert nur, was dieser Agent heute lesen darf. Nach der Antwort des
 * Anbieters gilt die Fassung als verwendet, als ungewiss oder, bei klarer Ablehnung, als nie gesendet.
 */
import type { NativeDraft } from '../../shared/contract/native'
import { messages } from '../../shared/i18n/current'
import type { AgentRecipient } from '../../shared/work-contexts/access'
import { BASE_ATTACHMENT, baseText } from '../../shared/work-contexts/base-context'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { Attached, SessionLinks } from '../../shared/work-contexts/session-links'
import type { NativeReason } from '../../shared/sessions/native-values'
import type { StoreReply, WorkContextStore } from '../ports/work-context-store'

type Access<T> = Promise<WorkContextAccess<T>>
type Refusal = Exclude<WorkContextAccess<never>, { value: never }>
type ProjectOf = (environment: string) => Promise<{ projectId: string } | Refusal>

/** Die Identität einer nativen Session, wie ihre Bindung sie bestätigt. */
export type Identity = { sessionId: string; providerId: string; accountId: string }

/** Der Empfänger aus der Bindung; als Agent gilt der Hauptagent der Instanz (Forschung 46). */
export const recipientOf = ({ sessionId, providerId, accountId }: Identity): AgentRecipient => ({
  kind: 'agent',
  session: sessionId,
  instance: providerId,
  agent: providerId,
  account: accountId
})

export interface WorkContextSessions {
  sessionLinks(environment: string): Access<SessionLinks>
  /** Macht den Stand zum Schreibziel der Session; mit `attached` als vorbereiteten Anhang. */
  attachSession(
    environment: string,
    id: string,
    session: Identity,
    attached: Attached | undefined,
    origin: boolean
  ): Access<true>
  detachSession(environment: string, session: string): Access<true>
}

/** Führt die Arbeit im Projekt des Ordners aus; ohne Projekt bleibt es bei dessen Grund (auch 63). */
export const inProjectOf =
  (projectOf: ProjectOf) =>
  async <T>(environment: string, work: (projectId: string) => Access<T>): Access<T> => {
    const project = await projectOf(environment)
    return 'reason' in project ? project : work(project.projectId)
  }

/** Eine Methode des Bestands mit dem Projekt des Ordners als erstem Argument; ohne Projekt dessen Grund. */
export const projectMethod =
  (projectOf: ProjectOf) =>
  <A extends unknown[], T>(work: (projectId: string, ...args: A) => Promise<StoreReply<T>>) =>
  async (environment: string, ...args: A): Access<T> => {
    const project = await projectOf(environment)
    return 'reason' in project ? project : work(project.projectId, ...args)
  }

export function sessionLinkMethods(store: WorkContextStore, projectOf: ProjectOf): WorkContextSessions {
  const inProject = inProjectOf(projectOf)
  return {
    sessionLinks: (environment) => inProject(environment, (projectId) => store.sessionLinks(projectId)),
    attachSession: (environment, id, session, attached, origin) =>
      inProject(environment, (projectId) =>
        store.attachSession(projectId, id, {
          session: session.sessionId,
          instance: session.providerId,
          account: session.accountId,
          attached,
          origin
        })
      ),
    detachSession: (environment, session) =>
      inProject(environment, (projectId) => store.detachSession(projectId, session))
  }
}

/** Eine native Session, wie der Versand sie sieht. */
interface Sending {
  entry: { environment: string }
  snapshot: Identity
}

/**
 * Eine Abrechnung nach dem Versand (58, 63, 70): Die Fenster laden Sessions, Quellen oder Übergabe
 * und die Rechteansicht der genannten Stände neu (`work-context-settled.ts`).
 */
export interface SettledChange {
  area: 'context' | 'sources' | 'continuation'
  session: string
  contexts: readonly string[]
}
export type Announce = (change: SettledChange) => void
const silent: Announce = () => undefined

/**
 * Nach der Antwort des Anbieters; ohne Grundkontext tut es nichts. `handedOver`: Der Auftrag ging an
 * `provider.start`; ohne Angabe gilt er als übergeben, die sichere Richtung.
 */
export type Settle = (reply: { value: unknown } | { reason: NativeReason }, handedOver?: boolean) => Promise<void>
/** `allowed`: die Freigabe gilt unmittelbar vor der Übergabe an den Anbieter noch (Widerruf wirkt sofort). */
type Prepared = { draft: NativeDraft; allowed: () => Promise<boolean>; settle: Settle } | { reason: NativeReason }

export interface ContextGate {
  prepare(item: Sending, draft: NativeDraft): Promise<Prepared>
}

/** Eine Ablehnung des Bestands als Grund des Chats: geändert, nicht erlaubt oder fehlend. */
function refusal(reply: Refusal): NativeReason {
  if (reply.reason === 'stale') return 'wrong-request'
  if (reply.reason === 'denied' || reply.reason === 'relink') return 'permission-required'
  if (reply.reason === 'not-found' || reply.reason === 'unavailable' || reply.reason === 'no-environment')
    return 'missing'
  return reply.reason === 'busy' ? 'busy' : 'storage'
}

/** Ein Speicherfehler der Session (`saveNative`): ungewiss nur, wenn der Auftrag schon beim Anbieter war. */
const NOT_SAVED: readonly NativeReason[] = ['storage', 'unsupported-version']
/**
 * Wie ein Auftrag nach der Antwort abgerechnet wird (D22). `unclear` bleibt ungewiss. Ein Auftrag, den
 * die Session nicht sichern konnte (`storage`, `unsupported-version`), ist nach `provider.start` ungewiss:
 * Er kann beim Anbieter angekommen sein, wie in `native-writer.ts`. Davor ging nichts hinaus; er gilt als
 * abgelehnt, der Anhang bleibt angehängt und wird nicht verbraucht. `invalid` bleibt die Rückgabe der Gates.
 */
export function settledAs(
  reply: { value: unknown } | { reason: NativeReason },
  handedOver = true
): 'sent' | 'unclear' | 'refused' {
  if ('value' in reply) return 'sent'
  if (reply.reason === 'unclear') return 'unclear'
  return handedOver && NOT_SAVED.includes(reply.reason) ? 'unclear' : 'refused'
}

/**
 * Eine Sperre des Arbeitsstands beim Versand (Widerruf, andere Identität): Der Auftrag gilt als neu zu
 * prüfen, nicht als Frage des Berechtigungsprofils, das der Chat sonst auf „nur lesen“ zurücksetzte.
 */
export function gateRefusal(reply: Refusal): NativeReason {
  const reason = refusal(reply)
  return reason === 'permission-required' ? 'wrong-request' : reason
}

const noSettle: Settle = async () => undefined
const always = async () => true
/** Die Abschnitte, deren Einträge der kurze Fortschritt zählt (`shortProgress` in `tasks.ts`). */
const PROGRESS_SECTIONS = { done: 'done-tasks', open: 'open-tasks', blockers: 'blockers', tests: 'tests' } as const
/** Wie viele Anhänge ein Auftrag tragen darf (`attachments` in `native-context.ts`). */
export const MAX_ATTACHMENTS = 8

type Ready = Exclude<Prepared, { reason: NativeReason }>

/** Ohne Wirkung des Gates: Der Auftrag geht unverändert weiter. */
export const unchanged = (draft: NativeDraft): Ready => ({ draft, allowed: always, settle: noSettle })

/** Projekt und Empfänger eines Auftrags, für die ein Gate prüft. */
type GateSubject = { projectId: string; recipient: AgentRecipient }

/** Ein Gate, das nur im Projekt des Ordners prüft; ohne Projekt geht der Auftrag unverändert weiter. */
export function projectGate(
  projectOf: ProjectOf,
  prepare: (subject: GateSubject, draft: NativeDraft) => Promise<Prepared>
): ContextGate {
  return {
    async prepare(item, draft) {
      const project = await projectOf(item.entry.environment)
      if ('reason' in project) return unchanged(draft)
      return prepare({ projectId: project.projectId, recipient: recipientOf(item.snapshot) }, draft)
    }
  }
}

/**
 * Mehrere Gates nacheinander auf einem Auftrag (58 Grundkontext, dann 63 Wissensquellen): Jedes
 * bekommt den Entwurf des vorigen. Lehnt eines ab oder trägt die Endliste mehr Anhänge, als ein
 * Auftrag darf, ging nichts hinaus: Die schon vorbereiteten geben ihre Vormerkung zurück. Erlaubt ist
 * der Versand nur, wenn alle ihn unmittelbar davor erlauben; die Antwort erreicht jedes.
 */
export function chainGates(gates: readonly ContextGate[]): ContextGate {
  return {
    async prepare(item, input) {
      const ready: Ready[] = []
      const release = async (reason: NativeReason) => {
        await Promise.all(ready.map((step) => step.settle({ reason: 'invalid' })))
        return { reason }
      }
      let draft = input
      for (const gate of gates) {
        const prepared = await gate.prepare(item, draft)
        if ('reason' in prepared) return release(prepared.reason)
        ready.push(prepared)
        draft = prepared.draft
      }
      if ((draft.attachments?.length ?? 0) > MAX_ATTACHMENTS) return release('invalid')
      return {
        draft,
        allowed: async () => (await Promise.all(ready.map((step) => step.allowed()))).every(Boolean),
        settle: async (reply, handedOver = true) => {
          await Promise.all(ready.map((step) => step.settle(reply, handedOver)))
        }
      }
    }
  }
}

/** Ohne Bestand der Arbeitsstände geht kein Auftrag mit Kontext hinaus. */
export function withoutContext(input: NativeDraft): Prepared {
  const { workContext, ...draft } = input
  return workContext ? { reason: 'unsupported' } : { draft, allowed: always, settle: noSettle }
}

/** Der Grundkontext als Anhang des ersten ausdrücklich gesendeten Auftrags (D22). */
export function contextGate(store: WorkContextStore, projectOf: ProjectOf, announce: Announce = silent): ContextGate {
  return {
    async prepare(item, input) {
      const { workContext, ...draft } = input
      if (!workContext) return { draft, allowed: always, settle: noSettle }
      const project = await projectOf(item.entry.environment)
      if ('reason' in project) return { reason: refusal(project) }
      const { projectId } = project
      const { sessionId } = item.snapshot
      const reserved = await store.reserveContext(projectId, workContext.id, {
        session: sessionId,
        recipient: recipientOf(item.snapshot),
        revision: workContext.revision,
        digest: workContext.digest,
        commandId: draft.commandId
      })
      if (!('value' in reserved)) return { reason: gateRefusal(reserved) }
      // Derselbe Auftrag noch einmal: Die Sitzung meldet ihr früheres Ergebnis, nichts geht neu hinaus.
      if (reserved.value.kind === 'repeat') return { draft, allowed: always, settle: noSettle }
      const { title, revision, base } = reserved.value
      const words = messages().workContextStructure
      const text = baseText(title, revision, base, {
        kinds: words.kinds,
        priorityName: words.tasks.priorityName,
        progress: words.tasks.progress
      })
      const attachments = [...(draft.attachments ?? []), { name: BASE_ATTACHMENT, text }]
      const references = [...draft.references, { kind: 'attachment' as const, name: BASE_ATTACHMENT }]
      const recipient = recipientOf(item.snapshot)
      // Was der Anhang trägt: die Abschnitte des Grundkontexts und die gezählten des Fortschritts.
      const counted = Object.entries(PROGRESS_SECTIONS).flatMap(([key, section]) =>
        base.progress[key as keyof typeof base.progress] ? [section] : []
      )
      const sections = [...new Set([...base.sections.map((section) => section.section), ...counted])]
      return {
        draft: { ...draft, attachments, references },
        // Unmittelbar vor der Übergabe: Freigabe und jeder getragene Abschnitt mit den heutigen Rechten.
        // Ein inzwischen privater Abschnitt sperrt den Anhang, statt still zu fehlen (S-12).
        allowed: async () => {
          const scope = { recipient, at: Date.now() }
          const replies = await Promise.all([
            store.check(projectId, workContext.id, scope, 'read'),
            ...sections.map((section) => store.check(projectId, workContext.id, scope, 'read', section))
          ])
          return replies.every((reply) => 'value' in reply)
        },
        settle: async (reply, handedOver) => {
          const outcome = settledAs(reply, handedOver)
          await store.settleContext(projectId, workContext.id, sessionId, draft.commandId, outcome)
          announce({ area: 'context', session: sessionId, contexts: [workContext.id] })
        }
      }
    }
  }
}
