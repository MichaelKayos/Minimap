import { APP_FILES, type AppData } from '../../ports/app-data'
import { toChoices, type SessionChoices } from '../../ports/session-choices'
import { usableContent } from '../../ports/stored-content'
import { asObject } from '../../../shared/util/as-object'
import { saveFailure } from './save-failure'

export function jsonSessionChoices(data: AppData): SessionChoices {
  const file = APP_FILES.newSession
  return {
    load(root) {
      const read = usableContent(data.read(file))
      return read.reason ? read : { value: toChoices(read.value?.[root]) }
    },
    save(root, value) {
      if (!value) {
        const read = usableContent(data.read(file))
        if (read.reason) return read
        if (!Object.hasOwn(read.value ?? {}, root)) return undefined
      }
      return saveFailure(
        data.update(file, (raw) => {
          const next = { ...asObject(raw) }
          if (value) next[root] = value
          else delete next[root]
          return next
        })
      )
    }
  }
}
