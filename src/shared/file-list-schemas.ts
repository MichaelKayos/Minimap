import * as v from 'valibot'
import { filledEntry, revision } from './util/value-schemas'
/** So viele Einträge prüft `existingFiles` höchstens, die Kandidaten einer Zeile im Terminal. */
export const MAX_CHECKED_FILES = 64
export const listing = v.object({
  folder: v.string(),
  revision,
  entries: v.exactOptional(
    v.array(
      v.object({
        name: v.string(),
        kind: v.picklist(['folder', 'file']),
        link: v.exactOptional(v.picklist(['inside', 'outside', 'broken']))
      })
    )
  )
})

export const targetOutput = v.nullable(v.object({ path: v.string(), kind: v.picklist(['folder', 'file']) }))

export const checkedPaths = v.pipe(v.array(filledEntry), v.maxLength(MAX_CHECKED_FILES))

export const checkedFiles = v.array(v.nullable(filledEntry))
