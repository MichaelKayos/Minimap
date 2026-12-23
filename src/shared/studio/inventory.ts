import * as v from 'valibot'
import { pluginSourceSchema, registrationSources, type RegistrationSource } from '../registration'

const number = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const instant = v.pipe(number, v.maxValue(8640000000000000))
const provider = v.object({
  id: v.string(),
  availability: v.picklist(['registered', 'unavailable', 'ready', 'signed-out', 'checking'])
})
const instance = v.object({
  instance: v.string(),
  kind: v.picklist(['terminal', 'host', 'session', 'workflow', 'turn']),
  owner: v.string(),
  state: v.picklist(['running', 'waiting', 'ended', 'unknown'])
})
const watcher = v.object({
  id: number,
  owner: v.string(),
  hub: v.optional(number),
  started: instant,
  ended: v.optional(instant),
  last: v.optional(v.object({ kind: v.picklist(['touched', 'ready', 'rescan', 'error']), at: instant })),
  keep: v.optional(number),
  skip: v.optional(number),
  depth: v.optional(v.pipe(number, v.maxValue(7)))
})

/** Für das Fenster nur Kennungen, Zustände und Zeitpunkte. Pfade und Inhalte entfallen. */
export const studioInventorySchema = v.object({
  providers: v.array(provider),
  host: v.boolean(),
  instances: v.array(instance),
  watchers: v.array(watcher),
  registrations: v.optional(
    v.array(
      v.object({
        id: number,
        source: v.union([
          pluginSourceSchema,
          v.custom<RegistrationSource>(
            (value) => typeof value === 'string' && Object.hasOwn(registrationSources, value)
          )
        ]),
        started: instant,
        ended: v.optional(instant),
        last: v.optional(instant),
        deliveries: number
      })
    ),
    () => []
  )
})
export type StudioInventory = v.InferOutput<typeof studioInventorySchema>
