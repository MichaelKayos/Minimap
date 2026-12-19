/**
 * Reine Regeln des nativen Schnellstarts (M15, Ticket 58; D10, D47, D48): welcher Stand
 * vorgeschlagen wird und welcher leere Chat wiederverwendet wird, statt einen zweiten zu öffnen.
 */
import type { Session } from '../../../shared/session'
import type { Feature, Ticket } from '../../../shared/workflow/model'
import type { View } from '../frame/view-history'
import type { LinkView } from '../../../shared/work-contexts/links'
import { suggestContext, type ContextSuggestion } from '../../../shared/work-contexts/session-links'

/** Wofür gestartet wird: Ticket und Feature als Pfad, wie das Board sie nennt. */
export interface StartFor {
  ticket?: string | undefined
  feature?: string | undefined
}

/**
 * Wofür der Hauptbereich gerade steht (D10): die Prüfseite eines Tickets nennt Ticket und Feature,
 * das Board eines Features das Feature, jeweils als Pfad wie die Verknüpfungen. Sonst nichts.
 */
export function subjectOfView(
  view: View,
  board: { tickets: readonly Pick<Ticket, 'path' | 'feature'>[]; features: readonly Pick<Feature, 'id' | 'path'>[] }
): StartFor {
  const featurePath = (id: string | undefined) => board.features.find((item) => item.id === id)?.path
  if (view.kind === 'board') {
    const feature = featurePath(view.feature)
    return feature === undefined ? {} : { feature }
  }
  if (view.kind !== 'review') return {}
  const feature = featurePath(board.tickets.find((item) => item.path === view.path)?.feature)
  return { ticket: view.path, ...(feature !== undefined && { feature }) }
}

/** Ein Stand mit dem, was für den Vorschlag zählt. */
interface Known {
  id: string
  links?: readonly LinkView[] | undefined
  /** Der Arbeitskopie des Starts zugeordnet. */
  checkout: boolean
  lastUsed?: number | undefined
}

const slashed = (path: string) => path.replaceAll('\\', '/').replace(/\/+$/, '')
/** Ein Verweis relativ zur Arbeitskopie passt, wenn der Pfad des Starts auf ihn endet. */
function refers(path: string | undefined, ref: string): boolean {
  if (!path) return false
  const full = slashed(path)
  const tail = slashed(ref)
  return full === tail || full.endsWith(`/${tail}`)
}

/** Ticket vor Feature vor Arbeitskopie vor letzter Verwendung; ein ausdrücklich gewählter Stand gewinnt. */
export function suggestFor(known: readonly Known[], subject: StartFor, chosen?: string): ContextSuggestion {
  if (chosen) return { kind: 'single', id: chosen, reason: 'checkout' }
  return suggestContext(
    known.map((item) => ({
      id: item.id,
      ticket: item.links?.some((link) => link.kind === 'ticket' && refers(subject.ticket, link.ref)) ?? false,
      feature: item.links?.some((link) => link.kind === 'feature' && refers(subject.feature, link.ref)) ?? false,
      checkout: item.checkout,
      lastUsed: item.lastUsed
    }))
  )
}

/** Ein leerer, freier Chat ohne Auftrag und Entwurf. */
export const untouched = (session: Session) =>
  session.kind === 'native' &&
  session.status === 'free' &&
  !session.lastMessage &&
  !session.hasNativeDraft &&
  !session.archived

/** Was am Eingabefeld eines Chats steht: offene Wahl, Ziel oder nichts. */
type Target = { choice: true } | { contextId: string | undefined }

/** Wird ein Vorschlag am Eingabefeld dasselbe zeigen wie `target`? */
export function showsSuggestion(wanted: ContextSuggestion, target: Target): boolean {
  if ('choice' in target) return wanted.kind === 'tie'
  return target.contextId === (wanted.kind === 'single' ? wanted.id : undefined)
}
