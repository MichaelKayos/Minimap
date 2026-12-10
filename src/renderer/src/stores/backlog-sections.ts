import { defineStore } from 'pinia'
import { ref } from 'vue'
import { toggled, type BacklogSection } from '../../../shared/workflow/backlog'
import { useSettingsStore } from './settings'

/**
 * Die eingeklappten Abschnitte des Feature Backlogs je Umgebung (workflow-board/49,
 * Entscheidung 5): gemerkt in den Einstellungen (`backlogCollapsed`). Ohne Umgebung
 * gilt die Wahl nur, solange das Fenster offen ist.
 */
export const useBacklogSectionsStore = defineStore('backlog-sections', () => {
  const settings = useSettingsStore()
  /** Die Wahl ohne Umgebung. */
  const withoutEnvironment = ref<BacklogSection[]>([])

  /** Lädt das Gemerkte einmal; was der Nutzer schon gewählt hat, gilt davor. */
  function follow(): void {
    settings.follow()
  }

  /** Die eingeklappten Abschnitte einer Umgebung; ohne Wahl ist alles offen. */
  function collapsedOf(environment: string | undefined): BacklogSection[] {
    return environment ? (settings.values.backlogCollapsed[environment] ?? []) : withoutEnvironment.value
  }

  /** Klappt einen Abschnitt auf oder zu und merkt es für die Umgebung. */
  function toggle(environment: string | undefined, section: BacklogSection): void {
    const next = toggled(collapsedOf(environment), section)
    if (!environment) withoutEnvironment.value = next
    else settings.set('backlogCollapsed', { ...settings.values.backlogCollapsed, [environment]: next })
  }

  return { follow, collapsedOf, toggle }
})
