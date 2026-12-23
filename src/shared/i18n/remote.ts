import type { Language } from '.'
import { remote as de } from './de/remote'
import { remote as en } from './en/remote'

/** Der Katalog für die Fernsteuerung wird mit ihrem Bedienfeld geladen. */
export function remoteText(language: Language): typeof de {
  return language === 'de' ? de : en
}
