import { effectScope } from 'vue'
import type { MinimapApi } from '../../../shared/contract'
import { followOnce, useFollowers } from './use-followers'
import { setLanguage } from './use-start-i18n'

/**
 * Einmal beim Start der Oberfläche. Das Folgen liegt in einem eigenen Scope (architecture/100), den
 * das Fenster besitzt; die Funktion gibt ihn zurück, `stop()` meldet die Sprache wieder ab.
 */
export function followLanguage(api: Pick<MinimapApi, 'language' | 'app'>): { stop(): void } {
  setLanguage(api.language)
  const scope = effectScope(true)
  scope.run(() => useFollowers([{ follow: followOnce(() => [api.app.onLanguageChanged(setLanguage)]) }]))
  // Nach „Neu laden“ ist der Wert vom Öffnen des Fensters vielleicht veraltet.
  void api.app.language().then(setLanguage, () => undefined)
  return scope
}
