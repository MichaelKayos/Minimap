/**
 * Vertrag der angehefteten Interaktionen (agent-driven-interactions/23; Q59, Q69): Favoriten und gespeicherte
 * Werkzeuge der Umgebung dieses Fensters, Anheften und Lösen. Nichts davon schreibt ins Projekt; eine Interaktion
 * einer anderen Umgebung ist `unauthorized`, ohne zu verraten, ob es sie gibt.
 */
import * as v from 'valibot'
import { interactionIdSchema } from '../interactions/ids'
import { pinKindSchema } from '../interactions/pins'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { none, request } from './define'

const entry = v.object({ interactionId: v.pipe(v.string(), v.maxLength(64)), kind: pinKindSchema })

const refused = v.object({ reason: v.picklist(INTERACTION_REASONS) })

export const interactionPins = {
  /** Je angehefteter Interaktion der Umgebung dieses Fensters ihre Art. */
  list: request('interaction-pins.list', { in: none, out: v.array(entry), reads: true }),
  /** Heftet eine Interaktion als Favorit oder Werkzeug an oder löst sie (`kind` fehlt). */
  set: request('interaction-pins.set', {
    in: v.object({ interactionId: interactionIdSchema, kind: v.optional(pinKindSchema) }),
    out: v.union([v.object({ interactionId: v.string(), kind: v.optional(pinKindSchema) }), refused])
  })
}
