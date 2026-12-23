/**
 * Vertrag des Exports einer Interaktion (agent-driven-interactions/24; Q35, Q40): Vorschau und Export einer gemerkten
 * Fassung als HTML, PDF, PNG oder JSON, eine Architekturansicht auch als SVG und Modell-JSON (Ticket 52). Die Oberfläche nennt nur Frage, Fassung, Format und Auswahl; den Stand baut
 * der Hauptprozess aus der gemerkten Fassung, das Ziel kommt aus dem Speicherdialog. Nur für eine Frage der Umgebung
 * dieses Fensters, sonst `unauthorized`, ohne zu verraten, ob es sie gibt.
 */
import * as v from 'valibot'
import { exportViewIdSchema } from '../interactions/export/architecture'
import { EXPORT_FORMATS, EXPORT_REASONS, exportSelectionSchema, OFFLINE_LIMITS } from '../interactions/export/document'
import { counterSchema, interactionIdSchema } from '../interactions/ids'
import { request } from './define'

const refused = v.object({ reason: v.picklist(EXPORT_REASONS), path: v.exactOptional(v.string()) })

export const interactionExport = {
  /** Was die Auswahl zur Fassung anbietet, ob sie aktiven Inhalt hat, die Grenzen ohne App und die Formate. */
  preview: request('interaction-export.preview', {
    in: v.object({ interactionId: interactionIdSchema, version: counterSchema }),
    out: v.union([
      v.object({
        offer: v.object({ answers: v.boolean(), quizKey: v.boolean(), quizAttempts: v.boolean() }),
        limits: v.array(v.picklist(OFFLINE_LIMITS)),
        active: v.exactOptional(v.literal('embedded_code')),
        formats: v.array(v.picklist(EXPORT_FORMATS))
      }),
      refused
    ]),
    reads: true
  }),
  /**
   * Baut den Stand, fragt nach dem Ziel und schreibt atomar. `cancelled`: Der Dialog wurde abgebrochen, nichts ist
   * geschrieben.
   */
  export: request('interaction-export.export', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      format: v.picklist(EXPORT_FORMATS),
      selection: exportSelectionSchema,
      /** Nur Architekturansicht (Ticket 52): die Sicht für SVG und Bericht; ohne die Ausgangssicht. */
      viewId: v.exactOptional(exportViewIdSchema)
    }),
    out: v.union([v.object({ status: v.picklist(['written', 'cancelled']) }), refused])
  })
}
