/**
 * Reiter und Fuß des Dialogs „Autopilot“ (always-on-agents/08, Spec Q31, Q39):
 * welche Knöpfe der Fuß zeigt und welcher davon der eine Hauptknopf ist, und
 * die Reiter (Tasten: `util/tabs.ts`). Reine Funktionen.
 */
import type { AutopilotSummary } from './autopilot-view'

export type AutopilotTab = 'tickets' | 'settings'
export const autopilotTabs: readonly AutopilotTab[] = ['tickets', 'settings']

type ToggleAction = 'switchOn' | 'resume' | 'switchOff'

/**
 * Der Fuß: links der Schalter („Einschalten“; bei „angehalten“ „Fortsetzen“
 * und „Ausschalten“; sonst „Ausschalten“), rechts „Schließen“ oder, bei
 * geänderten Einstellungen im Reiter „Einstellungen“, „Verwerfen“ und
 * „Übernehmen“. Höchstens ein Hauptknopf (Q31): „Übernehmen“, sonst
 * „Einschalten“ oder „Fortsetzen“. Ohne Stand kein Schalter.
 */
interface AutopilotFooter {
  toggle: ToggleAction[]
  apply: boolean
  primary: ToggleAction | 'apply' | undefined
}

export function footerOf(tone: AutopilotSummary['tone'] | undefined, changed: boolean): AutopilotFooter {
  const toggle: ToggleAction[] =
    tone === 'off' ? ['switchOn'] : tone === 'paused' ? ['resume', 'switchOff'] : tone === 'on' ? ['switchOff'] : []
  const lead = toggle[0] === 'switchOff' ? undefined : toggle[0]
  return { toggle, apply: changed, primary: changed ? 'apply' : lead }
}
