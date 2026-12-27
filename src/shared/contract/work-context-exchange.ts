/**
 * Vertrag der Austauschfassung (M15, Ticket 67; D15, D26, D27, ADR 0030). Ein Fenster handelt als
 * Nutzer: Es nennt Stand, Arbeitskopie aus den Zuordnungen und die Auswahl; Pfad und Text bestimmt der
 * Hauptprozess. Die Bestätigung gibt nur die Bindung der Vorschau zurück, nie Text oder Pfad.
 */
import * as v from 'valibot'
import {
  exchangeExpectSchema,
  exchangeOutcomeSchema,
  exchangePreviewSchema,
  exchangeSelectionSchema,
  type ExchangeOutcome,
  type ExchangePreview
} from '../work-contexts/exchange'
import { exchangeDecisionsSchema } from '../work-contexts/exchange-compare'
import {
  importExpectSchema,
  importOutcomeSchema,
  importPreviewSchema,
  type ImportOutcome,
  type ImportPreview
} from '../work-contexts/exchange-import'
import { idSchema } from '../work-contexts/model'
import { request } from './define'
import { access } from './work-contexts'

const target = { id: idSchema, checkoutId: idSchema, selection: exchangeSelectionSchema }

export const workContextExchange = {
  /** Die Vorschau gegenüber der Datei; schreibt nichts, legt keinen Ordner an. */
  preview: request('work-context-exchange.preview', {
    in: v.object(target),
    out: access<ExchangePreview>(exchangePreviewSchema),
    reads: true
  }),
  /** Schreibt genau die bestätigte Vorschau; jede Abweichung bricht ab. */
  write: request('work-context-exchange.write', {
    in: v.object({
      ...target,
      expect: exchangeExpectSchema,
      /** Ticket 68: je Änderung der Datei eine Entscheidung, wenn die Datei außerhalb geändert ist. */
      decisions: v.optional(exchangeDecisionsSchema),
      /** Ticket 68: Entfernen inzwischen nicht mehr freigegebener Abschnitte gesondert bestätigt. */
      withdraw: v.optional(v.boolean())
    }),
    out: access<ExchangeOutcome>(exchangeOutcomeSchema)
  }),
  /** Ticket 68: vergleicht Basis, lokale Fassung und Datei; schreibt nichts. */
  importPreview: request('work-context-exchange.import-preview', {
    in: v.object({ id: idSchema, checkoutId: idSchema }),
    out: access<ImportPreview>(importPreviewSchema),
    reads: true
  }),
  /** Ticket 68: übernimmt genau die bestätigte Vorschau mit den Entscheidungen in den lokalen Stand. */
  importApply: request('work-context-exchange.import', {
    in: v.object({
      id: idSchema,
      checkoutId: idSchema,
      operationId: idSchema,
      decisions: exchangeDecisionsSchema,
      expect: importExpectSchema
    }),
    out: access<ImportOutcome>(importOutcomeSchema)
  })
}
