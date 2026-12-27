import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { loadPlan, projectSteps } from '../composables/use-load-plan'

/** Eine Schrittliste pro Fenster, auch beim Übergang vom Modul zur eingebauten Ansicht. */
export const useProjectStartStore = defineStore('project-start', () => {
  const plan = loadPlan(projectSteps)
  const retry = shallowRef<() => void>()
  function unavailable(again: () => void) {
    plan.end('view', 'failed')
    retry.value = () => {
      retry.value = undefined
      plan.begin('view')
      again()
    }
  }
  return { ...plan, retry, unavailable }
})
