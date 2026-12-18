import { parse, record, string, unknown } from 'valibot'
import type { AppData } from '../../src/main/ports/app-data'

/** Die Verlaufsdatei bleibt über die Lebensdauer einer Registry hinaus erhalten. */
export function nativeAppData(): Pick<AppData, 'readChecked' | 'update'> {
  let value: Record<string, unknown> | undefined
  return {
    readChecked: () => ({ ok: true, value: structuredClone(value) }),
    update: (_, change) => {
      const next = change(structuredClone(value))
      if (next !== undefined) value = parse(record(string(), unknown()), structuredClone(next))
    }
  }
}
