/**
 * Vertrag des Austauschs mit dem Studio (agent-driven-interactions/20, Q46): eine gewählte Fassung einer Frage des
 * Fensters als Prototyp ins Studio, und der Stand eines Prototyps als neue Frage seiner Session zur Entscheidung.
 * Beides nur auf Klick des Nutzers und nur in der Umgebung des Fensters; die Herkunft im Prototyp ist nur Anzeige.
 */
import * as v from 'valibot'
import { counterSchema, interactionIdSchema, requestKeySchema } from '../interactions/ids'
import { STUDIO_EXCHANGE_REASONS } from '../interactions/studio-exchange'
import { isStudioId } from '../studio/ids'
import { prototypeSourceSchema } from '../studio/source'
import { request } from './define'

const refused = v.object({ reason: v.picklist(STUDIO_EXCHANGE_REASONS) })
const prototypeId = v.pipe(
  v.string(),
  v.check((id) => isStudioId('pr', id))
)

export const studioExchange = {
  /** Kopiert die Fassung `version` als neuen Prototyp; der Ordner der Kopie ist neu, nie ein vorhandener. */
  toStudio: request('studio-exchange.to-studio', {
    in: v.object({ interactionId: interactionIdSchema, version: counterSchema }),
    out: v.union([v.object({ prototypeId, source: prototypeSourceSchema }), refused])
  }),
  /**
   * Stellt den Stand des Prototyps als neue Frage seiner Session zur Entscheidung. `requestKey` entsteht einmal je
   * Dialog: Ein zweiter Klick legt keine zweite Frage an.
   */
  offer: request('studio-exchange.offer', {
    in: v.object({ prototypeId, requestKey: requestKeySchema }),
    out: v.union([v.object({ interactionId: interactionIdSchema }), refused])
  })
}
