import type { SettingsStore } from '@src/main/ports/settings-store'
import { readSettings } from '@src/shared/settings'

export function memorySettings(): SettingsStore {
  const values: Record<string, unknown> = {}
  return {
    load: () => readSettings(structuredClone(values)),
    save({ key, value }) {
      if (value === undefined) delete values[key]
      else values[key] = structuredClone(value)
      return undefined
    }
  }
}
