/**
 * Welche Session ihre eigene Datei für `--mcp-config` hat (Studio-Werkzeug, `minimap-interactions`), als Daten einer
 * Datei der App-Daten: die jüngsten `limit` Sessions. Unlesbares fällt beim Lesen weg.
 */
import * as v from 'valibot'
import { sessionIdSchema, type SessionId } from '../brands'
import { isRecord } from '../util/as-object'

/** Die gemerkten Sessions mit gültigem Eintrag, höchstens die jüngsten `limit`. */
export function readSessionConfigs<T>(stored: unknown, schema: v.GenericSchema<unknown, T>, limit: number) {
  const out: Record<string, T> = {}
  if (!isRecord(stored)) return out
  for (const [id, entry] of Object.entries(stored).slice(-limit)) {
    const parsed = v.safeParse(schema, entry)
    if (v.is(sessionIdSchema, id) && parsed.success) out[id] = parsed.output
  }
  return out
}

/** Der Stand mit `entry` für `session` als jüngstem Eintrag; ältere fallen über `limit` weg. */
export function withSessionConfig(now: unknown, session: SessionId, entry: unknown, limit: number) {
  const kept = Object.entries(isRecord(now) ? now : {}).filter(([id]) => id !== session)
  return Object.fromEntries([...kept.slice(-(limit - 1)), [session, entry]])
}
