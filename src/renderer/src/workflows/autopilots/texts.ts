import { autopilotTexts } from '../../../../shared/i18n/autopilots'
import { currentLanguage } from '../../composables/use-i18n'

/** Ein Name, kein Text: Er heißt in jeder Sprache gleich. */
export const GITHUB = 'GitHub'

/** Die Texte der Ansicht in der Sprache der App; in `computed` folgt der Text jedem Wechsel. */
export const texts = () => autopilotTexts[currentLanguage()]
