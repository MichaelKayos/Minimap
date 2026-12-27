import * as v from 'valibot'
import { orUndefined } from '../../shared/util/lenient'

const finite = v.pipe(v.number(), v.finite())
/** Größe ist Pflicht; Lage und „maximiert“ gelten nur, wenn sie taugen. */
export const savedSchema = v.object({
  x: orUndefined(finite),
  y: orUndefined(finite),
  width: finite,
  height: finite,
  maximized: v.optional(v.unknown())
})
