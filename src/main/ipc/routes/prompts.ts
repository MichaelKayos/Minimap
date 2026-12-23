/**
 * Die Prompttexte für das Fenster (cli-aufrufe/15): lesen, überschreiben, zurücksetzen. Der Vertrag nimmt nur
 * Fenster an; jede Änderung geht als `prompts.changed` an alle offenen Seiten.
 */
import { prompts as contract } from '../../../shared/contract/prompts'
import { broadcaster } from '../../page/publish'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Prompts } from '../../prompts'
import type { AppRouter } from '../sender'

export function routePrompts(router: AppRouter, prompts: Prompts, registry: Pick<WindowRegistry, 'pages'>): Disposable {
  const broadcast = broadcaster(() => registry.pages())
  const unfollow = prompts.onChanged((change) => broadcast(contract.changed, change))
  const area = router.area(contract, {
    texts: () => prompts.texts(),
    setOverride: ({ id, language, text }) => prompts.setOverride(id, language, text),
    resetOverride: ({ id, language }) => prompts.resetOverride(id, language)
  })
  return {
    dispose() {
      unfollow()
      area.dispose()
    }
  }
}
