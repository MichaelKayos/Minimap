import { readSettings } from '../../../shared/settings'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { SettingsStore } from '../../ports/settings-store'
import { writeFailure } from '../../ports/stored-content'

export function jsonSettings(data: AppData): SettingsStore {
  return {
    load() {
      const read = data.read(APP_FILES.settings)
      return read.ok ? readSettings(read.value ?? {}) : { reason: read.reason }
    },
    save({ key, value }) {
      const reason = writeFailure(data.setKey(APP_FILES.settings, key, value))
      return reason && { reason }
    }
  }
}
