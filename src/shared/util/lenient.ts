/** Gespeicherte Dateien lesen nachsichtig: Ein ungültiger Wert gilt als nicht gesetzt statt die Datei zu verwerfen. */
import * as v from 'valibot'

/** Der Wert nach `schema`, sonst `undefined`; fehlt er, bleibt er `undefined`. */
export const orUndefined = <const TSchema extends v.GenericSchema>(schema: TSchema) =>
  v.optional(
    v.union([
      schema,
      v.pipe(
        v.unknown(),
        v.transform((): undefined => undefined)
      )
    ])
  )
