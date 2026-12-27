/**
 * Fortsetzung in einem neuen Chat ohne DOM (M15, Ticket 70; D07, D22, D37, D41). Angeboten wird sie
 * unabhängig von einer nativen Verdichtung: Ziel ist ein nativer Chat, dessen Eingabefeld den
 * Entwurf hält, bis der Nutzer ausdrücklich sendet. Ein Terminal würde beim Start senden und bleibt
 * deshalb beim Dialog „Arbeit übergeben“.
 */
import type { Messages } from '../../../shared/i18n/de'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import type { ContinuationBlock } from '../../../shared/work-contexts/continuations'

type Words = Messages['nativeContinuation']

/** Nur native Ziele; das eigene zuerst, damit der Wechsel des Empfängers eine bewusste Wahl ist. */
export function continuationTargets(targets: readonly ProviderTarget[], own: string): ProviderTarget[] {
  const native = targets.filter((item) => item.kind === 'native')
  return [...native.filter((item) => item.instanceId === own), ...native.filter((item) => item.instanceId !== own)]
}

/** Der Grund einer Sperre als Wort; Unbekanntes heißt „Kein Zugriff“. */
export function blockWord(cause: ContinuationBlock, words: Words): string {
  const causes: Record<string, string> = words.causes
  return causes[cause] ?? words.causes.other
}

/** Was der Dialog zum Öffnen braucht: ein Ziel und Text; mit Arbeitsstand ein gelesenes Material. */
interface ContinuationForm {
  target: string
  contextId: string
  text: string
  material: { contextId: string } | undefined
  busy: boolean
}
export function canOpen(form: ContinuationForm): boolean {
  if (form.busy || !form.target || !form.text.trim()) return false
  return !form.contextId || form.material?.contextId === form.contextId
}

/** Wie viele Stände der Quellchat nachgeladen hat; sie gehen nicht mit, erst eine neue Auswahl. */
export function loadedCount(uses: readonly { contextId: string; outcome: string }[]): number {
  return new Set(uses.filter((use) => use.outcome !== 'pending').map((use) => use.contextId)).size
}
