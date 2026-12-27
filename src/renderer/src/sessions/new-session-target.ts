import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import { acceptsTemplate, templateProfile, type TemplateAgent } from '../../../shared/workflow/template-agent'
import type { NewSessionInput } from './new-session-form'

/** Wie die Session im Dialog „Neue Session“ läuft: im Chat, direkt in einer Shell oder im Terminal. */
interface StartWay {
  native: boolean
  direct: boolean
}

/**
 * Wie der Start läuft (infrastructure/27, eine Quelle für `use-new-session-start.ts` und
 * `use-new-session-submit.ts`): im Chat (`native`), direkt in einer Shell (`direct`) oder im
 * Terminal. Beides zugleich gibt es nicht: `direct` verlangt das Ziel `targets.direct` (ein
 * Terminal), `native` ein Ziel der Art `native` (`use-session-target.ts`).
 */
export function startMode(way: StartWay): 'native' | 'direct' | 'terminal' {
  if (way.native) return 'native'
  return way.direct ? 'direct' : 'terminal'
}

/**
 * Passt das gewählte Ziel nicht zum Agenten der Vorlage (session-templates)? Eine eingestellte
 * Vorlage (`configured`) verlangt im Terminal genau ihr Modell und ihren Aufwand; direkt
 * gestartet lassen die sich nicht setzen. Ohne Vorlage oder Ziel passt alles.
 */
export function templateIncompatible(
  requirement: TemplateAgent | undefined,
  selected: ProviderTarget | undefined,
  state: StartWay & Pick<NewSessionInput, 'model' | 'effort'>
): boolean {
  if (!requirement || !selected) return false
  if (!acceptsTemplate(requirement, selected)) return true
  if (requirement.mode !== 'configured' || state.native) return false
  return state.direct || state.model !== requirement.model || (state.effort || null) !== requirement.effort
}

/** Die Texte für die Bestätigung des Agenten einer Vorlage (`providerSettings`). */
interface ConfirmLabels {
  confirmTerminal: string
  confirmCoding: string
  confirmRead: string
}

/** Was der Haken vor dem Start bestätigt: im Terminal das Terminal, im Chat Schreiben oder nur Lesen. */
export function confirmLabelOf(requirement: TemplateAgent | undefined, native: boolean, labels: ConfirmLabels): string {
  if (!requirement) return ''
  if (!native) return labels.confirmTerminal
  return templateProfile(requirement) === 'approval' ? labels.confirmCoding : labels.confirmRead
}

/**
 * Der Zustand unter der Wahl der Session-Art: kann das Studio nicht damit starten, sagt er das;
 * sonst der Hinweis des Anbieters mit der Alternative, sonst der Zustand des Ziels.
 */
export function targetStatusOf(
  state: { studioBlocked: boolean; startHint: string | undefined; status: string },
  texts: { unsupported: string; alternative: string }
): string {
  if (state.studioBlocked) return texts.unsupported
  return state.startHint ? `${state.startHint} · ${texts.alternative}` : state.status
}
