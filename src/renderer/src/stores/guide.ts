import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
import { useEnvironmentStore } from './environment'

function session() {
  return {
    pointId: '',
    last: '',
    decision: false,
    started: false,
    paused: false,
    diff: false,
    scroll: 0,
    marks: new Map<string, 'seen' | 'later' | 'confirmed'>(),
    objections: new Map<string, string>()
  }
}

/** Pro Fenster und Ticket. Rücksprünge aus Details oder Prüfwerkzeugen erhalten denselben Punkt. */
export const useGuideStore = defineStore('guide', () => {
  const environment = useEnvironmentStore()
  const records = reactive(new Map<string, ReturnType<typeof session>>())
  const progress = ref<{ path: string; verified: number; total: number }>()
  const requested = ref('')
  function of(path: string) {
    const key = JSON.stringify([environment.environment?.path, path])
    if (!records.has(key)) records.set(key, session())
    return records.get(key)!
  }
  function start(path: string, id?: string) {
    const record = of(path)
    if (id) {
      record.pointId = id
      record.decision = false
    }
    record.started = true
    record.paused = false
    requested.value = path
  }
  function lookup(path: string) {
    return records.get(JSON.stringify([environment.environment?.path, path]))
  }
  return { of, start, requested, lookup, progress }
})
