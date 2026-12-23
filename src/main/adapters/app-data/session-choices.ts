import { APP_FILES, type AppData } from '../../ports/app-data'
import { toChoices, type SessionChoices } from '../../ports/session-choices'
import { asObject } from '../../../shared/util/as-object'

export function jsonSessionChoices(data: AppData): SessionChoices {
  const file = APP_FILES.newSession
  return {
    load(root) {
      try {
        return { value: toChoices(asObject(data.read(file))[root]) }
      } catch {
        return { reason: 'io' }
      }
    },
    save(root, value) {
      try {
        if (!value && !Object.hasOwn(asObject(data.read(file)), root)) return undefined
        let saved = false
        data.update(file, (raw) => {
          const next = { ...asObject(raw) }
          if (value) next[root] = value
          else delete next[root]
          saved = true
          return next
        })
        return saved ? undefined : { reason: 'unsupported-version' }
      } catch {
        return { reason: 'io' }
      }
    }
  }
}
