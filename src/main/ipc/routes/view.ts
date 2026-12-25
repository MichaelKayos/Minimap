/**
 * Die Ansicht je Fenster (agenten-zugriff/05): Das Fenster meldet, was es zeigt, und den Schalter
 * „Seite mitsenden“; dazu, was aus einer Aktion des Steuerns wurde (agenten-zugriff/10).
 */
import { view as contract } from '../../../shared/contract/view'
import type { Disposable } from '../../ports/disposable'
import type { Steering, Views } from '../../view'
import type { AppRouter } from '../sender'

export function routeView(router: AppRouter, views: Pick<Views, 'changed'> & Pick<Steering, 'steered'>): Disposable {
  return router.area(contract, {
    changed: (report, sender) => views.changed(sender, report),
    steered: (answer, sender) => views.steered(sender, answer)
  })
}
