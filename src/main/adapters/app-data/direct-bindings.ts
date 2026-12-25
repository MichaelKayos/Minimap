import * as v from 'valibot'
import { sessionIdSchema, type SessionId } from '../../../shared/brands'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { DirectBindings, DirectBinding } from '../../ports/session-origins'

const binding = v.object({ instanceId: v.string(), conversation: sessionIdSchema })
const unavailable = { reason: 'storage' } as const
const file = APP_FILES.directAliases

function entries(record: Record<string, unknown> = {}) {
  const values: [SessionId, DirectBinding][] = []
  for (const [key, raw] of Object.entries(record)) {
    const id = v.safeParse(sessionIdSchema, key)
    const parsed = v.safeParse(binding, raw)
    if (id.success && parsed.success) values.push([id.output, parsed.output])
  }
  return values
}

export function jsonDirectBindings(data: AppData): DirectBindings {
  return {
    load() {
      const read = data.read(file)
      return read.ok ? { value: entries(read.value) } : unavailable
    },
    insert(id, row) {
      const written = data.update(
        file,
        (current) => {
          const record = v.safeParse(v.optional(v.record(v.string(), v.unknown()), {}), current)
          if (!record.success || Object.hasOwn(record.output, id)) return undefined
          if (
            entries(record.output).some(
              ([local, { conversation }]) =>
                local === row.conversation || conversation === row.conversation || conversation === id
            )
          )
            return undefined
          return { ...record.output, [id]: row }
        },
        { onCorrupt: 'preserve' }
      )
      return written.ok || unavailable
    }
  }
}
