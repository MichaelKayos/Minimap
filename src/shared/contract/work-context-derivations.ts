/**
 * Vertrag der abgeleiteten Dokumente (M15, Ticket 64; D36, D37). Ein Fenster handelt als Nutzer:
 * Überblick erstellen oder sicher neu erstellen, redigieren, den geprüften Text freigeben und
 * verwerfen. Material und Zusammenfassungen der Agenten laufen nicht über diesen Vertrag.
 */
import * as v from 'valibot'
import {
  derivationPurposeSchema,
  derivationTextSchema,
  derivationViewSchema,
  type DerivationView
} from '../work-contexts/derivations'
import { idSchema } from '../work-contexts/model'
import { request } from './define'
import { access } from './work-contexts'

const one = access<DerivationView>(derivationViewSchema)
const derivation = v.object({ id: idSchema, derivationId: idSchema })

export const workContextDerivations = {
  /** Die Ableitungen eines Stands mit ihrem Zustand nach den heutigen Rechten. */
  list: request('work-context-derivations.list', {
    in: v.object({ id: idSchema }),
    out: access<DerivationView[]>(v.array(derivationViewSchema)),
    reads: true
  }),
  /** Ein lokaler Überblick ohne Anbieter; `replace` ersetzt eine Ableitung durch einen neuen. */
  overview: request('work-context-derivations.overview', {
    in: v.object({ id: idSchema, purpose: derivationPurposeSchema, replace: v.optional(idSchema) }),
    out: one
  }),
  redact: request('work-context-derivations.redact', {
    in: v.object({ ...derivation.entries, text: derivationTextSchema }),
    out: one
  }),
  /**
   * Gibt genau den gesehenen Text frei (Prüfsumme); Quellrechte bleiben unverändert. `confirmOrigin`
   * bestätigt bei unklarer Herkunft auch diese (S-38).
   */
  release: request('work-context-derivations.release', {
    in: v.object({
      ...derivation.entries,
      digest: v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/)),
      confirmOrigin: v.optional(v.literal(true))
    }),
    out: one
  }),
  discard: request('work-context-derivations.discard', { in: derivation, out: access<true>(v.literal(true)) })
}
