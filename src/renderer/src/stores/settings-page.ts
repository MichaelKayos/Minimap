import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { SettingsGroup } from '../settings/settings-groups'

/**
 * Die Seite „Einstellungen“ (app-rahmen/75): zu welcher Gruppe sie rollen soll und welche
 * gerade sichtbar ist. Der Sprung ist kein Teil der Ansicht und kein Schritt für Zurück
 * und Vor; die Seite löst ihn ein (`take`). Die sichtbare Gruppe markiert die Gliederung
 * in der Seitenleiste.
 */
export const useSettingsPageStore = defineStore('settings-page', () => {
  const jump = ref<SettingsGroup>()
  const visible = ref<SettingsGroup>('general')

  /** Merkt den Sprung; die Gruppe gilt gleich als sichtbar, auch wenn die Seite sie nicht ganz nach oben rollen kann. */
  function jumpTo(group: SettingsGroup): void {
    jump.value = group
    visible.value = group
  }

  /** Der offene Sprung, nur einmal. */
  function take(): SettingsGroup | undefined {
    const group = jump.value
    jump.value = undefined
    return group
  }

  return { jump, visible, jumpTo, take }
})
