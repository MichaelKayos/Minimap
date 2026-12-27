/**
 * Die Zweige einer gespeicherten Ansicht (architektur.md, Speicher; Q33): je Frage-ID die lokalen Antworten, ob der
 * Nutzer sie bestätigt hat, und die Grundlage dazu (`paths.ts`). Eigene Datei ohne Abhängigkeit zur Interaktion,
 * damit auch der Entwurf einer Fragerunde (Ticket 15, `quick/grilling-round.ts`) sie lesen kann, ohne einen
 * Importkreis über das Verzeichnis der Kurztypen.
 */
import * as v from 'valibot'
import { localIdSchema } from './ids'

/** Höchstens so viele Einträge je Zuordnung. */
const MAX_ITEMS = 200

const entries = <T extends v.GenericSchema>(item: T) =>
  v.pipe(
    v.record(localIdSchema, item),
    v.check((value) => Object.keys(value).length <= MAX_ITEMS)
  )

/**
 * Wogegen eine Antwort bestätigt wurde: die verlangten Optionen ihrer
 * Voraussetzungen und die damals gezeigte Empfehlung (paths.ts).
 */
const basisSchema = v.strictObject({
  prerequisites: entries(localIdSchema),
  recommendation: v.optional(localIdSchema)
})

/** Ein Zweig: die lokalen Antworten, ob der Nutzer sie bestätigt hat, und optional die Grundlage dazu. */
const branchSchema = v.strictObject({
  answers: entries(v.unknown()),
  confirmed: v.boolean(),
  basis: v.optional(basisSchema)
})

/** Aktive und inaktive Zweige je Frage-ID; eine ID steht nie in beiden. */
export const branchesSchema = v.pipe(
  v.strictObject({ active: entries(branchSchema), inactive: entries(branchSchema) }),
  v.check(({ active, inactive }) => !Object.keys(active).some((id) => Object.hasOwn(inactive, id)))
)
