import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../app/api'
import type { StorageRequest, StorageReply } from '../../../shared/harness/storage'

/** Eine Aufbewahrungsänderung pro Fenster, auch beim Wechsel der Ansicht. */
export const useHarnessStorage = defineStore('harness-storage', () => {
  const busy = ref(false)
  async function execute(input: StorageRequest): Promise<StorageReply> {
    if (busy.value) return { reason: 'busy' }
    busy.value = true
    try {
      return await api.harnessDetails.storage(input)
    } catch {
      return { reason: 'storage' }
    } finally {
      busy.value = false
    }
  }
  return { execute, busy }
})
