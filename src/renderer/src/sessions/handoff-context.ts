/**
 * Ein Arbeitsstand in der Übergabe an einen anderen Agenten (M15, Ticket 59; D07, D19, D22, D29).
 * Ein nativer Chat, der Anhänge bestätigt, erhält die geprüfte Fassung als vorbereiteten Anhang: Sie
 * geht erst mit seinem ersten ausdrücklich gesendeten Auftrag hinaus. Sonst, etwa für eine CLI ohne
 * Anhang, bleibt nur der kontrollierte Textentwurf, den der Nutzer sieht und bearbeitet.
 */
import type { LifecycleState } from '../../../shared/work-contexts/lifecycle'

type ContextMode = 'attach' | 'text'

/** Anhang nur für einen nativen Chat mit bestätigten Anhängen. */
export function contextMode(kind: 'native' | 'terminal', attachments: string | undefined): ContextMode {
  return kind === 'native' && attachments === 'confirmed' ? 'attach' : 'text'
}

/** Vorgewählt ist das Schreibziel der Quelle, solange es aktiv ist; sonst kein Stand. */
export function initialContext(
  target: string | undefined,
  contexts: readonly { id: string; state?: LifecycleState | undefined }[]
): string {
  const found = contexts.find((item) => item.id === target)
  return found && (found.state ?? 'active') === 'active' ? found.id : ''
}

interface Version {
  revision: number
  digest: string
}

/** Die bestätigte Fassung gilt nur unverändert: dieselbe Revision und derselbe Grundkontext. */
export const sameVersion = (confirmed: Version, current: Version | undefined): boolean =>
  !!current && current.revision === confirmed.revision && current.digest === confirmed.digest

/** Hängt den Grundkontext als Text an, sichtbar und nur einmal. */
export function withContext(text: string, context: string): string {
  const block = context.trim()
  if (!block || text.includes(block)) return text
  return [text, block].filter(Boolean).join('\n\n')
}
