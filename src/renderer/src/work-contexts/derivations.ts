/**
 * Was der Reiter „Ableitungen“ zeigt (M15, Ticket 64): Art, Zustand als Wort mit Grund der Sperre,
 * und die Herkunft je Dokument aus Ersteller, Zweck und Fassungen der Quellen. Reine Logik ohne Vue.
 */
import type { DerivationView } from '../../../shared/work-contexts/derivations'
import type { Messages } from '../../../shared/i18n/de'

type Words = Messages['workContextDerivations']
const NAMED_CAUSES = ['private', 'revoked', 'not-exported', 'source-missing'] as const

/** Der Zustand als Wort; gesperrt mit Grund, freigegeben auch veraltet erkennbar. */
export function derivationState(item: DerivationView, words: Words): string {
  const { state, stale, cause } = item.status
  const parts = [words.states[state]]
  if (state === 'locked') {
    const named = NAMED_CAUSES.find((name) => name === cause)
    parts.push(named ? words.causes[named] : words.causes.other)
  }
  if (stale && state !== 'stale') parts.push(words.states.stale)
  return parts.join(' · ')
}

/** Die Herkunft: Ersteller, Zweck und je Quelle Fassung und Zahl der Abschnitte; ohne Herkunft nichts. */
export function derivationOrigin(item: DerivationView, words: Words): string | undefined {
  const origin = item.origin
  if (!origin) return undefined
  const creator =
    origin.creator.kind === 'agent' ? words.creators.agent(origin.creator.agent) : words.creators[origin.creator.kind]
  const sources = origin.sources.map((source) => words.source(source.revision, source.sections.length))
  return [creator, words.purposes[origin.purpose], ...sources].join(' · ')
}

/**
 * Neu erstellen lässt sich, was nicht der Nutzer selbst redigiert hat; Freigeben nur ein redigierter Text,
 * gesperrt bis geprüft auch noch einmal mit Bestätigung der Herkunft.
 */
export const canRecreate = (item: DerivationView): boolean => item.kind !== 'redacted'
export const canRelease = (item: DerivationView): boolean =>
  item.kind === 'redacted' && item.status.state !== 'released'
