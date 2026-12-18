import { defineStore } from 'pinia'
import { ref } from 'vue'

/** Der Handbuchbesuch gehört zum Fenster. Die darunterliegende Arbeitsansicht bleibt erhalten. */
export const useManualStore = defineStore('manual', () => {
  const visible = ref(false)
  const current = ref<string>()
  function select(id?: string) {
    current.value = id
  }
  function open(id?: string) {
    select(id)
    visible.value = true
  }
  function close() {
    visible.value = false
  }
  return { visible, current, open, close, select }
})
