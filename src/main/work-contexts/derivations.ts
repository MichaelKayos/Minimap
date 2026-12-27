/**
 * Abgeleitete Dokumente je Fenster (M15, Ticket 64; D36, D37, ADR 0029). Den lokalen Überblick baut
 * Minimap selbst aus dem Material, das der Bestand für Empfänger und Zweck gefiltert hat; kein Anbieter
 * ist beteiligt. Ein Agent bekommt für eine Zusammenfassung nur dieses Material und reicht den Text mit
 * dessen Grundlage ein; der Ersteller kommt aus dem Empfänger, nie aus der Eingabe. Redigieren,
 * Freigeben und Verwerfen bleiben beim Nutzer.
 */
import { messages } from '../../shared/i18n/current'
import type { Recipient } from '../../shared/work-contexts/access'
import {
  derivationText,
  OVERVIEW_ENTRIES,
  type DerivationMaterial,
  type DerivationPurpose,
  type DerivationSource,
  type DerivationUse,
  type DerivationView
} from '../../shared/work-contexts/derivations'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { WorkContextStore } from '../ports/work-context-store'
import { inProjectOf } from './sessions'

type Access<T> = Promise<WorkContextAccess<T>>
type Refusal = Exclude<WorkContextAccess<never>, { value: never }>
type ProjectOf = (environment: string) => Promise<{ projectId: string } | Refusal>

/** Was ein Agent für eine Zusammenfassung erhält und mit seinem Text zurückgibt. */
interface SummaryMaterial {
  text: string
  basis: DerivationSource
}

/** Was ein Empfänger mit Ableitungen tun kann; jede Anfrage geht durch die zentrale Prüfung. */
export interface DerivationAccess {
  derivations(environment: string, id: string): Access<DerivationView[]>
  /** Ein lokaler Überblick ohne Anbieter, gefiltert für diesen Empfänger und Zweck. */
  overview(environment: string, id: string, purpose: DerivationPurpose): Access<DerivationView>
  /** Das Material für einen Auftrag zur Zusammenfassung: nur zulässige Abschnitte. */
  summaryMaterial(environment: string, id: string, purpose: DerivationPurpose): Access<SummaryMaterial>
  summarize(
    environment: string,
    id: string,
    input: { text: string; basis: DerivationSource; purpose: DerivationPurpose }
  ): Access<DerivationView>
  /** Die Prüfung unmittelbar vor der Weitergabe. */
  useDerivation(
    environment: string,
    id: string,
    derivationId: string,
    purpose: DerivationPurpose
  ): Access<DerivationUse>
}

/** Die Ableitungen des Nutzers im Fenster. */
export interface WorkContextDerivations {
  derivations(environment: string, id: string): Access<DerivationView[]>
  /** Erstellt einen Überblick; mit `replace` ersetzt er eine Ableitung: sicher neu erstellt. */
  overview(environment: string, id: string, purpose: DerivationPurpose, replace?: string): Access<DerivationView>
  redact(environment: string, id: string, derivationId: string, text: string): Access<DerivationView>
  releaseDerivation(
    environment: string,
    id: string,
    derivationId: string,
    digest: string,
    confirmOrigin?: boolean
  ): Access<DerivationView>
  discardDerivation(environment: string, id: string, derivationId: string): Access<true>
}

/** Die gefilterten Abschnitte als Text; mit `limit` gekürzt für den Überblick. */
function textOf(material: DerivationMaterial, limit?: number): string {
  const words = messages()
  return derivationText(
    material.title,
    material.revision,
    material.sections,
    { kinds: words.workContextStructure.kinds, more: words.workContextDerivations.more },
    limit
  )
}

export function derivationAccess(
  store: WorkContextStore,
  projectOf: ProjectOf,
  recipient: Recipient,
  now: () => number
): DerivationAccess & Pick<WorkContextDerivations, 'overview'> {
  const inProject = inProjectOf(projectOf)
  /** Der Zeitpunkt gilt je Anfrage: Erst unmittelbar vor der Wirkung wird geprüft. */
  const as = () => ({ recipient, at: now() })
  return {
    derivations: (environment, id) => inProject(environment, (projectId) => store.derivations(projectId, id, as())),
    overview: (environment, id, purpose, replace?: string) =>
      inProject(environment, async (projectId) => {
        const material = await store.derivationMaterial(projectId, id, purpose, as())
        if (!('value' in material)) return material
        const text = textOf(material.value, OVERVIEW_ENTRIES)
        const input = { kind: 'overview' as const, text, basis: material.value.basis, purpose, replace }
        return store.recordDerivation(projectId, id, input, as())
      }),
    summaryMaterial: (environment, id, purpose) =>
      inProject(environment, async (projectId) => {
        const material = await store.derivationMaterial(projectId, id, purpose, as())
        if (!('value' in material)) return material
        return { value: { text: textOf(material.value), basis: material.value.basis } }
      }),
    summarize: (environment, id, input) =>
      inProject(environment, (projectId) => store.recordDerivation(projectId, id, { kind: 'summary', ...input }, as())),
    useDerivation: (environment, id, derivationId, purpose) =>
      inProject(environment, (projectId) => store.useDerivation(projectId, id, derivationId, purpose, as()))
  }
}

export function derivationMethods(
  store: WorkContextStore,
  projectOf: ProjectOf,
  now: () => number
): WorkContextDerivations {
  const inProject = inProjectOf(projectOf)
  const own = derivationAccess(store, projectOf, { kind: 'user' }, now)
  return {
    derivations: own.derivations,
    overview: own.overview,
    redact: (environment, id, derivationId, text) =>
      inProject(environment, (projectId) => store.redact(projectId, id, derivationId, text)),
    releaseDerivation: (environment, id, derivationId, digest, confirmOrigin) =>
      inProject(environment, (projectId) =>
        store.releaseDerivation(projectId, id, derivationId, digest, confirmOrigin)
      ),
    discardDerivation: (environment, id, derivationId) =>
      inProject(environment, (projectId) => store.discardDerivation(projectId, id, derivationId))
  }
}
