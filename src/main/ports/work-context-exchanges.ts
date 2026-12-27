/**
 * Port „Arbeitsstände“, Teil Austauschfassung (M15, Ticket 67; ADR 0030). Der Bestand liefert den
 * Inhalt, den der Export heute aufnehmen darf, gefiltert in einer Transaktion mit den heutigen Rechten,
 * und merkt sich je Stand und Arbeitskopie die letzte bestätigte Fassung und einen offenen Versuch.
 * Den Text der Datei speichert er nie; Dateien schreibt nur der Dienst.
 */
import * as v from 'valibot'
import {
  exchangeMaterialSchema,
  exchangeRecordSchema,
  type ExchangeAttempt,
  type ExchangeMaterial
} from '../../shared/work-contexts/exchange'
import { idSchema } from '../../shared/work-contexts/model'
import type { StoreReply } from './work-context-store'

/** Wie ein Versuch ausging: geschrieben mit der Dateiversion danach, oder verworfen. */
type ExchangeSettlement = { kind: 'written'; version: string } | { kind: 'dropped' }

type ContextOp<K extends string, T = object> = { op: K; projectId: string; id: string; checkoutId: string } & T
export type ExchangeRequest =
  | ContextOp<'exchange-material', { at: number }>
  | ContextOp<'begin-exchange', { attempt: ExchangeAttempt; at: number }>
  | ContextOp<'settle-exchange', { settlement: ExchangeSettlement; at: number }>

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextExchangeStore {
  /** Zulässige Abschnitte mit Einträgen, zurückgehaltene Schlüssel und die gemerkte Fassung dieser Kopie. */
  exchangeMaterial(projectId: string, id: string, checkoutId: string): Reply<ExchangeMaterial>
  /** Vermerkt den Versuch vor dem Schreiben; ein älterer offener Versuch muss vorher abgeglichen sein. */
  beginExchange(projectId: string, id: string, checkoutId: string, attempt: ExchangeAttempt): Reply<true>
  /** Schließt den offenen Versuch ab: als neue Basis oder verworfen. Ohne Versuch ändert sich nichts. */
  settleExchange(projectId: string, id: string, checkoutId: string, settlement: ExchangeSettlement): Reply<true>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => ExchangeRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>

const version = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const attemptSchema = exchangeRecordSchema.entries.pending.wrapped
const settlementSchema = v.variant('kind', [
  v.object({ kind: v.literal('written'), version }),
  v.object({ kind: v.literal('dropped') })
])

/** Die Methoden dieses Teils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function exchangeMethods(inContext: InContext, now: () => number): WorkContextExchangeStore {
  return {
    exchangeMaterial: (projectId, id, checkoutId) =>
      inContext(
        projectId,
        id,
        [idSchema, checkoutId],
        (input) => ({ op: 'exchange-material', projectId, id, checkoutId: input, at: now() }),
        exchangeMaterialSchema
      ),
    beginExchange: (projectId, id, checkoutId, attempt) =>
      inContext(
        projectId,
        id,
        [v.object({ checkoutId: idSchema, attempt: attemptSchema }), { checkoutId, attempt }],
        (input) => ({ op: 'begin-exchange', projectId, id, ...input, at: now() }),
        v.literal(true)
      ),
    settleExchange: (projectId, id, checkoutId, settlement) =>
      inContext(
        projectId,
        id,
        [v.object({ checkoutId: idSchema, settlement: settlementSchema }), { checkoutId, settlement }],
        (input) => ({ op: 'settle-exchange', projectId, id, ...input, at: now() }),
        v.literal(true)
      )
  }
}
