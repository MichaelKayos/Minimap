import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useSettingsStore } from './settings'

/** Eine Auswahl gehört zum Fenster. Nur die Darstellung wird je Ordner gemerkt. */
export const useProjectMapNavigation = defineStore('project-map-navigation', () => {
  const target = ref<{ folder: string; id: string }>()
  function select(folder: string, id: string) {
    target.value = { folder, id }
  }
  function take(folder: string) {
    const value = target.value
    target.value = undefined
    return value?.folder === folder ? value.id : undefined
  }
  return { target, select, take }
})

export function useMapPreferences(folder: () => string) {
  const settings = useSettingsStore()
  const current = computed(() => settings.values.projectMapView[folder()] ?? { list: false, overview: true, days: 30 })
  function set(patch: Partial<{ list: boolean; overview: boolean; days: number }>) {
    if (folder()) settings.setEntry('projectMapView', folder(), { ...current.value, ...patch })
  }
  const list = computed({ get: () => current.value.list, set: (value: boolean) => set({ list: value }) })
  const overview = computed({ get: () => current.value.overview, set: (value: boolean) => set({ overview: value }) })
  const days = computed({
    get: () => current.value.days,
    set: (value: number) => {
      if (Number.isSafeInteger(value) && value >= 0 && value <= 3650) set({ days: value })
    }
  })
  return { list, overview, days }
}
