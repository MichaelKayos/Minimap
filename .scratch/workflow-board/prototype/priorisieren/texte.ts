/** Die neuen Texte des Entwurfs; beim Bau (Tickets 61, 62) wandern sie in `src/shared/i18n/de` und `en`. */
import type { Language } from '@src/shared/i18n'

const de = {
  up: 'Nach oben',
  down: 'Nach unten',
  autopilot: 'Autopilot',
  local: 'lokal gespeichert',
  position: (title: string, at: number, of: number) => `${title}: Position ${at} von ${of}`
}

const en: typeof de = {
  up: 'Move up',
  down: 'Move down',
  autopilot: 'Autopilot',
  local: 'saved locally',
  position: (title: string, at: number, of: number) => `${title}: position ${at} of ${of}`
}

export type Texts = typeof de
export const textsFor = (language: Language): Texts => (language === 'en' ? en : de)
