/**
 * Vertrag des endgültigen Löschens (M15, Ticket 72; D38, D39, D45). Ein Fenster handelt als Nutzer:
 * erst den Umfang lesen, dann genau diesen Umfang bestätigen. Das Ereignis nennt nur die Kennung,
 * nie den Namen: Den zeigt allein das bestätigende Fenster kurz in seiner Erfolgsmeldung.
 */
import * as v from 'valibot'
import { deletionScopeSchema, storeInfoSchema, type DeletionScope, type StoreInfo } from '../work-contexts/deletion'
import { idSchema } from '../work-contexts/model'
import { event, none, request } from './define'
import { access, confirmedAt } from './work-contexts'

export const workContextDeletion = {
  /** Was die Löschung entfernen würde; ändert nichts, ein Abbruch braucht keine Anfrage. */
  scope: request('work-context-deletion.scope', {
    in: v.object({ id: idSchema }),
    out: access<DeletionScope>(deletionScopeSchema),
    reads: true
  }),
  /** Löscht endgültig; ein seit der Anzeige geänderter Umfang ergibt `stale`. */
  remove: request('work-context-deletion.remove', {
    in: v.object({ id: idSchema, scope: deletionScopeSchema }),
    out: access<true>(v.literal(true))
  }),
  /** Platzbedarf des Bestands und nach einer Rücksicherung erneut Gelöschtes (S-60, S-61); ändert nichts. */
  store: request('work-context-deletion.store', {
    in: none,
    out: access<StoreInfo>(storeInfoSchema),
    reads: true
  }),
  /** Erst nach der bestätigten Transaktion: Der Stand ist gelöscht; offene Ansichten räumen ihn weg. */
  deleted: event('work-context-deletion.deleted', v.object({ id: idSchema, ...confirmedAt }), { role: 'state' })
}
