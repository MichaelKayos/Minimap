/**
 * Die Werte in der Frontmatter einer Release-Datei, die Lesen und Oberfläche gleich prüfen: Text, Tag, Ticket und
 * Eintrag im Umfang. Ohne den YAML-Leser.
 */
import * as v from 'valibot'
import type { ScopeEntry } from './model'

const MAX_TEXT = 200

/** Gibt es den Tag im Kalender? `v.isoDate` prüft nur die Form und nähme den 30. Februar. */
function isCalendarDay(value: string): boolean {
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value)
}

export const releaseText = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_TEXT))
export const releaseDay = v.pipe(v.string(), v.isoDate(), v.check(isCalendarDay))

/** Ob `value` ein Tag `JJJJ-MM-TT` ist, den es im Kalender gibt (Festlegung 6). */
export const isReleaseDay = (value: string): boolean => v.is(releaseDay, value)

/** Ein Ordnername oder die ID eines Epics: großzügig, denn beide kommen auch von Hand. */
const areaOrEpic = v.pipe(v.string(), v.maxLength(MAX_TEXT), v.regex(/^[^\s/\\](?:[^/\\]*[^\s/\\])?$/))
/** `<bereich>/NN`. */
export const ticketId = v.pipe(v.string(), v.maxLength(MAX_TEXT), v.regex(/^[^\s/\\](?:[^/\\]*[^\s/\\])?\/\d{2,}$/))

/** Genau ein bekannter Schlüssel je Eintrag. */
export const scopeEntry = v.union([
  v.pipe(
    v.strictObject({ epic: areaOrEpic }),
    v.transform(({ epic }): ScopeEntry => ({ kind: 'epic', id: epic }))
  ),
  v.pipe(
    v.strictObject({ feature: areaOrEpic }),
    v.transform(({ feature }): ScopeEntry => ({ kind: 'feature', id: feature }))
  ),
  v.pipe(
    v.strictObject({ ticket: ticketId }),
    v.transform(({ ticket }): ScopeEntry => ({ kind: 'ticket', id: ticket }))
  )
])

/** Ob der Eintrag so in einer Datei stehen kann, dass ihn das Lesen wieder annimmt. */
export const isScopeEntry = ({ kind, id }: ScopeEntry): boolean => v.is(scopeEntry, { [kind]: id })
