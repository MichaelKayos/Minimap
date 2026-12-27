/**
 * Port „Arbeitsstände“, Teil Ableitungen (M15, Ticket 64; D36, D37, ADR 0029). Material für einen
 * Überblick oder eine Zusammenfassung filtert der Bestand mit der zentralen Prüfung für Empfänger und
 * Zweck; beim Sichern prüft er dieselbe Grundlage in derselben Transaktion erneut. Zustand und
 * Sperre ergeben sich bei jedem Lesen und jeder Verwendung aus den heutigen Rechten. Redigieren,
 * Freigeben und Verwerfen bleiben beim Nutzer; diese Methoden nehmen kein `as`.
 */
import * as v from 'valibot'
import { idSchema } from '../../shared/work-contexts/model'
import {
  derivationMaterialSchema,
  derivationPurposeSchema,
  derivationSourceSchema,
  derivationTextSchema,
  derivationUseSchema,
  derivationViewSchema,
  type DerivationMaterial,
  type DerivationPurpose,
  type DerivationSource,
  type DerivationUse,
  type DerivationView
} from '../../shared/work-contexts/derivations'
import { accessScopeSchema, type AccessScope } from './work-context-access'
import type { StoreReply } from './work-context-store'

/** Was ein Ersteller sichert: einen lokalen Überblick oder eine Zusammenfassung mit ihrer Grundlage. */
interface NewDerivation {
  kind: 'overview' | 'summary'
  text: string
  basis: DerivationSource
  purpose: DerivationPurpose
  /** Ersetzt eine Ableitung desselben Stands: sicher neu erstellt, nur durch den Nutzer. */
  replace?: string | undefined
}
const newDerivationSchema = v.object({
  kind: v.picklist(['overview', 'summary']),
  text: derivationTextSchema,
  basis: derivationSourceSchema,
  purpose: derivationPurposeSchema,
  replace: v.optional(idSchema)
})

type ContextOp<K extends string, T = object> = { op: K; projectId: string; id: string } & T
export type DerivationRequest =
  | ContextOp<'derivations', { at: number; as?: AccessScope | undefined }>
  | ContextOp<'derivation-material', { purpose: DerivationPurpose; as: AccessScope }>
  | ContextOp<'record-derivation', NewDerivation & { as: AccessScope }>
  | ContextOp<'redact', { derivationId: string; text: string; at: number }>
  | ContextOp<'release-derivation', { derivationId: string; digest: string; at: number; confirmOrigin?: boolean }>
  | ContextOp<'use-derivation', { derivationId: string; purpose: DerivationPurpose; as: AccessScope }>
  | ContextOp<'discard-derivation', { derivationId: string }>

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextDerivationStore {
  /** Mit Zustand; ein anderer Empfänger als der Nutzer sieht nur, was er heute lesen darf. */
  derivations(projectId: string, id: string, as?: AccessScope): Reply<DerivationView[]>
  /** Die heutige Fassung, gefiltert für Empfänger und Zweck; ohne zulässigen Abschnitt `invalid`. */
  derivationMaterial(
    projectId: string,
    id: string,
    purpose: DerivationPurpose,
    as: AccessScope
  ): Reply<DerivationMaterial>
  /** Sichert nach erneuter Prüfung der Grundlage; sonst `stale`. */
  recordDerivation(projectId: string, id: string, input: NewDerivation, as: AccessScope): Reply<DerivationView>
  /** Ein redigierter Text erbt die Herkunft seiner Vorlage; freigegeben ist er nicht. */
  redact(projectId: string, id: string, derivationId: string, text: string): Reply<DerivationView>
  /** Gibt genau den geprüften Text frei; eine andere Prüfsumme ergibt `stale`. Quellrechte bleiben. */
  /** `confirmOrigin`: bestätigt bei unklarer Herkunft auch diese (S-38). */
  releaseDerivation(
    projectId: string,
    id: string,
    derivationId: string,
    digest: string,
    confirmOrigin?: boolean
  ): Reply<DerivationView>
  /** Die Prüfung unmittelbar vor einer Verwendung. */
  useDerivation(
    projectId: string,
    id: string,
    derivationId: string,
    purpose: DerivationPurpose,
    as: AccessScope
  ): Reply<DerivationUse>
  discardDerivation(projectId: string, id: string, derivationId: string): Reply<true>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => DerivationRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>

const digest = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/))

/** Die Methoden des Ableitungsteils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function derivationMethods(inContext: InContext, now: () => number): WorkContextDerivationStore {
  const scoped = <S extends v.GenericSchema>(schema: S) => v.object({ value: schema, as: accessScopeSchema })
  const view = derivationViewSchema
  return {
    derivations: (projectId, id, as) =>
      inContext(
        projectId,
        id,
        [v.optional(accessScopeSchema), as],
        (read) => ({ op: 'derivations', projectId, id, at: now(), ...(read && { as: read }) }),
        v.array(view)
      ),
    derivationMaterial: (projectId, id, purpose, as) =>
      inContext(
        projectId,
        id,
        [scoped(derivationPurposeSchema), { value: purpose, as }],
        (read) => ({ op: 'derivation-material', projectId, id, purpose: read.value, as: read.as }),
        derivationMaterialSchema
      ),
    recordDerivation: (projectId, id, input, as) =>
      inContext(
        projectId,
        id,
        [scoped(newDerivationSchema), { value: input, as }],
        (read) => ({
          op: 'record-derivation',
          projectId,
          id,
          kind: read.value.kind,
          text: read.value.text,
          basis: read.value.basis,
          purpose: read.value.purpose,
          ...(read.value.replace !== undefined && { replace: read.value.replace }),
          as: read.as
        }),
        view
      ),
    redact: (projectId, id, derivationId, text) =>
      inContext(
        projectId,
        id,
        [v.object({ derivationId: idSchema, text: derivationTextSchema }), { derivationId, text }],
        (read) => ({ op: 'redact', projectId, id, ...read, at: now() }),
        view
      ),
    releaseDerivation: (projectId, id, derivationId, value, confirmOrigin) =>
      inContext(
        projectId,
        id,
        [v.object({ derivationId: idSchema, digest }), { derivationId, digest: value }],
        (read) => ({
          op: 'release-derivation',
          projectId,
          id,
          ...read,
          at: now(),
          ...(confirmOrigin && { confirmOrigin })
        }),
        view
      ),
    useDerivation: (projectId, id, derivationId, purpose, as) =>
      inContext(
        projectId,
        id,
        [
          v.object({ derivationId: idSchema, purpose: derivationPurposeSchema, as: accessScopeSchema }),
          { derivationId, purpose, as }
        ],
        (read) => ({ op: 'use-derivation', projectId, id, ...read }),
        derivationUseSchema
      ),
    discardDerivation: (projectId, id, derivationId) =>
      inContext(
        projectId,
        id,
        [idSchema, derivationId],
        (read) => ({ op: 'discard-derivation', projectId, id, derivationId: read }),
        v.literal(true)
      )
  }
}
