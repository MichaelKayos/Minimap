/** Die Ansicht je Fenster (agenten-zugriff/05): Das Fenster meldet, was es zeigt, und den Schalter „Seite mitsenden“. */
import { view as contract } from '../../../shared/contract/view'
import type { Disposable } from '../../ports/disposable'
import type { Views } from '../../view'
import type { AppRouter } from '../sender'

export function routeView(router: AppRouter, views: Pick<Views, 'changed'>): Disposable {
  return router.area(contract, {
    changed: (report, sender) => views.changed(sender, report)
  })
}
