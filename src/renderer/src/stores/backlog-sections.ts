import { defineStore } from 'pinia'
import { ref } from 'vue'
import { toggled } from '../../../shared/workflow/backlog'
import type { BacklogSection } from '../../../shared/workflow/backlog-sections'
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

  const reviewPosition = ref<{ path: string; top: number }>()
  const reviewExpanded = ref(false)
  return { collapsedOf, toggle, reviewPosition, reviewExpanded }
})
