import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { api } from '../app/api'
import type { MapData } from '../../../shared/project-map'

function empty(): MapData {
  return { nodes: [], folded: {} }
}

export const useProjectMapStore = defineStore('project-map', () => {
  const data = shallowRef<MapData>(empty())
  const state = ref<'ready' | 'loading' | 'failed'>('loading')
  let turn = 0
  let stop: (() => void) | undefined

  function hide() {
    turn++
    if (!stop) return
    stop()
    stop = undefined
    void api.projectMap.hide().catch(() => undefined)
  }
  function reset() {
    hide()
    data.value = empty()
    state.value = 'loading'
  }
  async function show(days = 30) {
    hide()
    const id = ++turn
    let received = false
    stop = api.projectMap.onSnapshot((next) => {
      if (id !== turn) return
      received = true
      data.value = next
      state.value = 'ready'
    })
    const result = await api.projectMap.show({ days }).catch(() => undefined)
    if (received || turn !== id) return
    if (!result || 'reason' in result) {
      data.value = empty()
      state.value = 'failed'
      return
    }
    data.value = result
    state.value = 'ready'
  }
  return { data, state, show, hide, reset }
})
