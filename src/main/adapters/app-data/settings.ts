import { readSettings } from '../../../shared/settings'
import { asObject } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { SettingsStore } from '../../ports/settings-store'

export function jsonSettings(data: AppData): SettingsStore {
  return {
    load() {
      const read = data.readChecked(APP_FILES.settings)
      return read.ok ? readSettings(read.value ?? {}) : { reason: read.reason }
    },
    save({ key, value }) {
      try {
        let written = false
        data.update(APP_FILES.settings, (current) => {
          const next = { ...asObject(current) }
          if (value === undefined) delete next[key]
          else next[key] = value
          written = true
          return next
        })
        return written ? undefined : { reason: 'unsupported-version' }
      } catch {
        return { reason: 'io' }
      }
    }
  }
}
