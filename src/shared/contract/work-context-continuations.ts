/**
 * Vertrag der Fortsetzung in einem neuen Chat (M15, Ticket 70; D07, D22, D36, D37, D41). Ein Fenster
 * handelt als Nutzer: Es liest den Grundkontext als Text, bindet den bestätigten Text an einen neuen
 * Chat seines Ordners und entfernt eine unverwendete Bindung. Instanz und Konto des neuen Chats
 * bestimmt der Hauptprozess aus dessen Bindung. Nichts hier sendet: Erst der nächste ausdrücklich
 * gesendete Auftrag des neuen Chats nimmt die Übergabe mit.
 */
import * as v from 'valibot'
import {
  continuationMaterialSchema,
  continuationSchema,
  type Continuation,
  type ContinuationMaterial
} from '../work-contexts/continuations'
import { derivationSourceSchema, derivationTextSchema } from '../work-contexts/derivations'
import { idSchema } from '../work-contexts/model'
import { event, none, request } from './define'
import { access, confirmedAt } from './work-contexts'

const session = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const done = access<true>(v.literal(true))

export const workContextContinuations = {
  /** Der Grundkontext eines Stands als Text mit seiner Grundlage; liest nur. */
  material: request('work-context-continuations.material', {
    in: v.object({ id: idSchema }),
    out: access<ContinuationMaterial>(continuationMaterialSchema),
    reads: true
  }),
  /** Alle Bindungen des Projekts mit Text und Zustand. */
  list: request('work-context-continuations.list', {
    in: none,
    out: access<Continuation[]>(v.array(continuationSchema)),
    reads: true
  }),
  /** Sichert den bestätigten Text als Ableitung und bindet ihn an den neuen Chat `session`. */
  bind: request('work-context-continuations.bind', {
    in: v.object({ id: idSchema, session, source: session, text: derivationTextSchema, basis: derivationSourceSchema }),
    out: done
  }),
  drop: request('work-context-continuations.drop', { in: v.object({ session }), out: done }),
  changed: event('work-context-continuations.changed', v.object({ session, ...confirmedAt }), { role: 'state' })
}
