import { createNativeSessions } from '@src/main/sessions'
import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { parse, record, string, unknown } from 'valibot'
import type { AppData } from '../../src/main/ports/app-data'

/** Die Verlaufsdatei bleibt über die Lebensdauer einer Registry hinaus erhalten. */
export function nativeAppData(): Pick<AppData, 'read' | 'update'> {
  let value: Record<string, unknown> | undefined
  return {
    read: () => ({ ok: true, value: structuredClone(value) }),
    update: (_, change) => {
      const next = change(structuredClone(value))
      if (next === undefined) return { ok: false, reason: 'unchanged' }
      value = parse(record(string(), unknown()), structuredClone(next))
      return { ok: true }
    }
  }
}

type Remaining<T> = T extends [unknown, ...infer R] ? R : never
export function testSessions(
  data: ReturnType<typeof nativeAppData>,
  ...parts: Remaining<Parameters<typeof createNativeSessions>>
) {
  return createNativeSessions(jsonNativeHistory(data), ...parts)
}
