/**
 * Der Fuß des Dialogs „Autopilot“ (always-on-agents/08, Spec Q39; app-rahmen/89): welche Knöpfe des Schalters er zeigt
 * und welcher davon der eine Hauptknopf ist. Die Einstellungen stehen seit app-rahmen/89 als Abschnitt auf der Seite
 * Einstellungen; der Dialog hat keine Reiter mehr. Reine Funktion.
 */
import type { AutopilotSummary } from './autopilot-view'

type ToggleAction = 'switchOn' | 'resume' | 'switchOff'

/**
 * Der Fuß: links der Schalter („Einschalten“; bei „angehalten“ und beim Warten auf ein Limit ohne Zeitpunkt „Fortsetzen“ und „Ausschalten“; sonst „Ausschalten“),
 * rechts „Schließen“. Höchstens ein Hauptknopf: „Einschalten“ oder „Fortsetzen“. Ohne Stand kein Schalter.
 */
interface AutopilotFooter {
  toggle: ToggleAction[]
  primary: ToggleAction | undefined
}

export function footerOf(summary: Pick<AutopilotSummary, 'tone' | 'held'> | undefined): AutopilotFooter {
  const tone = summary?.tone
  const stopped = tone === 'paused' || (tone === 'on' && summary?.held)
  const toggle: ToggleAction[] =
    tone === 'off' ? ['switchOn'] : stopped ? ['resume', 'switchOff'] : tone === 'on' ? ['switchOff'] : []
  return { toggle, primary: toggle[0] === 'switchOff' ? undefined : toggle[0] }
}
