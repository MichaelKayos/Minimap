/** Der Stand der Verbindung eines Ordners, wie ihn die Seite „Azure DevOps“ zeigt (azure-devops/02). */
import * as v from 'valibot'

/**
 * Eine Verbindung zum Anzeigen. Ohne die Regeln der Namen, weil das Manifest des Vertrags ihre Muster nicht abbildet;
 * der Hauptprozess prüft jeden Namen mit `azureConnectionSchema`, bevor er hier steht.
 */
const shownConnectionSchema = v.object({ organization: v.string(), project: v.string() })

export const connectionStateSchema = v.variant('kind', [
  /** Keine Verbindung; der Vorschlag kommt aus `origin`. */
  v.object({ kind: v.literal('none'), suggestion: v.optional(shownConnectionSchema) }),
  /** Die Datei nennt eine Verbindung, die auf diesem Rechner niemand bestätigt hat; `before` ist die bestätigte davor. */
  v.object({
    kind: v.literal('unconfirmed'),
    connection: shownConnectionSchema,
    before: v.optional(shownConnectionSchema)
  }),
  /** Die Prüfung läuft. */
  v.object({ kind: v.literal('checking'), connection: shownConnectionSchema }),
  v.object({ kind: v.literal('connected'), connection: shownConnectionSchema })
])
export type ConnectionState = v.InferOutput<typeof connectionStateSchema>
