/**
 * Vertrag der Verknüpfungen von Interaktionen mit Feature und Ticket (agent-driven-interactions/19, Q44): die
 * Verknüpfungen von Hand der Interaktionen der Umgebung dieses Fensters und das Verknüpfen oder Lösen einer. Die
 * automatischen über die Session rechnet die Oberfläche aus dem Board (`linksOf`). Nichts davon schreibt ins
 * Projekt; eine Interaktion einer anderen Umgebung ist `unauthorized`, ohne zu verraten, ob es sie gibt.
 */
import * as v from 'valibot'
import { interactionIdSchema } from '../interactions/ids'
import { linkTargetSchema, MAX_MANUAL_LINKS } from '../interactions/links'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { none, request } from './define'

const entry = v.object({
  interactionId: v.pipe(v.string(), v.maxLength(64)),
  targets: v.pipe(v.array(linkTargetSchema), v.maxLength(MAX_MANUAL_LINKS))
})

const refused = v.object({ reason: v.picklist(INTERACTION_REASONS) })

export const interactionLinks = {
  /** Je Interaktion der Umgebung dieses Fensters ihre Verknüpfungen von Hand. */
  list: request('interaction-links.list', { in: none, out: v.array(entry), reads: true }),
  /** Verknüpft (`linked`) oder löst eine Interaktion mit Feature oder Ticket; schreibt nur in die App-Daten. */
  set: request('interaction-links.set', {
    in: v.object({ interactionId: interactionIdSchema, target: linkTargetSchema, linked: v.boolean() }),
    out: v.union([entry, refused])
  })
}
