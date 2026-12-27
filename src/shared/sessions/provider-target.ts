/**
 * Wohin eine Session startet: Instanz eines Anbieters und Art (Terminal oder nativ). Eigenes Modul ohne die Schemas
 * des Angebots (`./provider-offer.ts`): Die Einstellungen lädt die Oberfläche vor dem ersten Bild (`npm run budget`).
 */
import * as v from 'valibot'

export const instanceId = v.pipe(v.string(), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/), v.brand('InstanceId'))
export type InstanceId = v.InferOutput<typeof instanceId>
export const providerTarget = v.strictObject({ instanceId, kind: v.picklist(['terminal', 'native']) })
export type ProviderTarget = v.InferOutput<typeof providerTarget>
