import type { ExtensionData } from '@src/main/azure-devops'
import { asObject } from '@src/shared/util/as-object'

/** `api.data` im Speicher; `flags` lassen Lesen oder Speichern scheitern. */
export function memoryExtensionData() {
  let data: Record<string, unknown> = {}
  const flags = { fails: false, unreadable: false }
  const api: ExtensionData = {
    loadData: async () => (flags.unreadable ? { reason: 'invalid' } : { data: structuredClone(data) }),
    saveData: async (next) => {
      if (flags.fails) return { reason: 'failed' }
      data = structuredClone({ ...next })
      return { saved: true }
    }
  }
  /** Verändert den Eintrag jedes Ordners an Minimap vorbei. */
  const spoil = (change: (entry: Record<string, unknown>) => Record<string, unknown>): void => {
    data = Object.fromEntries(Object.entries(data).map(([key, entry]) => [key, change(asObject(entry))]))
  }
  return { api, flags, read: () => data, spoil }
}
