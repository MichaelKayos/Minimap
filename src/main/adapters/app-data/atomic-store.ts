import * as v from 'valibot'
import type { AtomicStore } from '../../ports/atomic-store'
import type { AppData, AppFile } from '../../ports/app-data'

export function jsonStore<T>(
  data: Pick<AppData, 'readChecked' | 'update'>,
  file: AppFile,
  schema: v.GenericSchema<unknown, T>
): AtomicStore<T> {
  const optional = v.optional(schema)
  function decode(raw: unknown) {
    const parsed = v.safeParse(optional, raw)
    return parsed.success ? { value: parsed.output } : ({ reason: 'corrupt' } as const)
  }
  return {
    read() {
      const current = data.readChecked(file)
      return current.ok ? decode(current.value) : { reason: 'unavailable' }
    },
    change(apply) {
      let result: ReturnType<AtomicStore<T>['change']> = 'unavailable'
      try {
        data.update(
          file,
          (raw) => {
            const read = decode(raw)
            if ('reason' in read) {
              result = 'corrupt'
              return undefined
            }
            const next = apply(read.value)
            if (next === undefined) {
              result = 'unchanged'
              return undefined
            }
            if (!v.is(schema, next)) {
              result = 'corrupt'
              return undefined
            }
            result = 'saved'
            return next
          },
          { onCorrupt: 'preserve' }
        )
        return result
      } catch {
        return 'unavailable'
      }
    }
  }
}
