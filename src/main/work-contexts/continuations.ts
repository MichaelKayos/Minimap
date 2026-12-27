/**
 * Fortsetzung in einem neuen Chat je Fenster (M15, Ticket 70; D07, D22, D36, D37, D41, ADR 0029,
 * ADR 0031). Das Material ist der Grundkontext, gefiltert für den Nutzer zum Lesen: Private Abschnitte
 * fehlen schon im Bestand, übrig bleiben die Abschnitte des Grundkontexts. Den redigierten Text sichert
 * der Nutzer als eigene Ableitung (64) mit dieser Grundlage; der Bestand prüft sie dabei erneut. Erst
 * der nächste ausdrücklich gesendete Auftrag des neuen Chats legt ihn bei (`continuationGate`): Dort
 * prüft der Bestand die heutigen Rechte genau dieses Empfängers. Kein Anbieter ist bis dahin beteiligt.
 */
import { messages } from '../../shared/i18n/current'
import {
  baseSections,
  CONTINUATION_ATTACHMENT,
  type Continuation,
  type ContinuationMaterial
} from '../../shared/work-contexts/continuations'
import { derivationText, sectionsDigest, type DerivationSource } from '../../shared/work-contexts/derivations'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { WorkContextStore } from '../ports/work-context-store'
import {
  inProjectOf,
  projectGate,
  unchanged,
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

/** Was der Nutzer bestätigt: den redigierten Text mit der Grundlage, die das Material nannte. */
interface ContinuationInput {
  session: Identity
  source: string
  text: string
  basis: DerivationSource
}

export interface WorkContextContinuations {
  /** Der Grundkontext als Text zum Prüfen und Redigieren; ohne Abschnitte `invalid`. */
  continuationMaterial(environment: string, id: string): Access<ContinuationMaterial>
  /** Sichert den bestätigten Text als Ableitung und bindet ihn an den neuen Chat; nichts wird gesendet. */
  bindContinuation(environment: string, id: string, input: ContinuationInput): Access<true>
  continuations(environment: string): Access<Continuation[]>
  dropContinuation(environment: string, session: string): Access<true>
  /** Legt die bestätigte Übergabe dem nächsten gesendeten Auftrag bei (Anschluss an den Versand aus 58). */
  continuationGate: ContextGate
}

const user = { kind: 'user' } as const

function gate(store: WorkContextStore, projectOf: ProjectOf, announce: Announce): ContextGate {
  return projectGate(projectOf, async ({ projectId, recipient }, draft) => {
    const { commandId } = draft
    const reserved = await store.reserveContinuation(projectId, { session: recipient.session, recipient, commandId })
    // Eine Sperre zeigt die Übergabe selbst; der Auftrag gilt als neu zu prüfen, nicht als Frage
    // des Berechtigungsprofils, das der Chat sonst auf „nur lesen“ zurücksetzen würde.
    if (!('value' in reserved)) return { reason: gateRefusal(reserved) }
    if (reserved.value.kind !== 'ready') return unchanged(draft)
    const { text, contextId, derivationId } = reserved.value
    const settle: Settle = async (reply, handedOver) => {
      await store.settleContinuation(projectId, recipient.session, commandId, settledAs(reply, handedOver))
      announce({ area: 'continuation', session: recipient.session, contexts: [contextId] })
    }
    const attachments = [...(draft.attachments ?? []), { name: CONTINUATION_ATTACHMENT, text }]
    if (attachments.length > MAX_ATTACHMENTS) {
      await settle({ reason: 'invalid' })
      return { reason: 'invalid' }
    }
    const references = [...draft.references, { kind: 'attachment' as const, name: CONTINUATION_ATTACHMENT }]
    return {
      draft: { ...draft, attachments, references },
      // Ein Widerruf zwischen Prüfung und Übergabe wirkt sofort.
      allowed: async () => {
        const scope = { recipient, at: Date.now() }
        const use = await store.useDerivation(projectId, contextId, derivationId, 'read', scope)
        return 'value' in use && use.value.kind === 'usable' && !use.value.stale
      },
      settle
    }
  })
}

export function continuationMethods(
  store: WorkContextStore,
  projectOf: ProjectOf,
  now: () => number,
  announce: Announce = () => undefined
): WorkContextContinuations {
  const inProject = inProjectOf(projectOf)
  async function material(projectId: string, id: string): Promise<WorkContextAccess<ContinuationMaterial>> {
    const [read, layouts] = await Promise.all([
      store.derivationMaterial(projectId, id, 'read', { recipient: user, at: now() }),
      store.structure(projectId, id)
    ])
    if (!('value' in read)) return read
    if (!('value' in layouts)) return layouts
    const sections = baseSections(read.value.sections, layouts.value)
    if (!sections.length) return { reason: 'invalid' }
    const { title, revision } = read.value
    const words = messages()
    const text = derivationText(title, revision, sections, {
      kinds: words.workContextStructure.kinds,
      more: words.workContextDerivations.more
    })
    const keys = sections.map((section) => section.section)
    return {
      value: {
        title,
        revision,
        text,
        basis: { contextId: id, revision, sections: keys, digest: sectionsDigest(sections) }
      }
    }
  }
  return {
    continuationMaterial: (environment, id) => inProject(environment, (projectId) => material(projectId, id)),
    bindContinuation: (environment, id, { session, source, text, basis }) =>
      inProject(environment, async (projectId) => {
        const input = { kind: 'summary' as const, text, basis, purpose: 'read' as const }
        const doc = await store.recordDerivation(projectId, id, input, { recipient: user, at: now() })
        if (!('value' in doc)) return doc
        const { sessionId, providerId, accountId } = session
        const binding = {
          session: sessionId,
          source,
          instance: providerId,
          account: accountId,
          derivationId: doc.value.id
        }
        return store.bindContinuation(projectId, id, binding)
      }),
    continuations: (environment) => inProject(environment, (projectId) => store.continuations(projectId)),
    dropContinuation: (environment, session) =>
      inProject(environment, (projectId) => store.dropContinuation(projectId, session)),
    continuationGate: gate(store, projectOf, announce)
  }
}
