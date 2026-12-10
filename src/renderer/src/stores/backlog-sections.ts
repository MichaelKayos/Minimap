import { defineStore } from 'pinia'
import { ref } from 'vue'
import { toggled, type BacklogSection } from '../../../shared/workflow/backlog'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'

/**
 * Die eingeklappten Abschnitte des Feature Backlogs je Umgebung (workflow-board/49,
 * Entscheidung 5): gemerkt im Hauptprozess wie der Reiter der Seitenleiste
 * (technik/144). Ohne Umgebung gilt die Wahl nur, solange das Fenster offen ist.
 */
export const useBacklogSectionsStore = defineStore('backlog-sections', () => {
  const sections = ref<Record<string, BacklogSection[]>>({})
  let following = false

  /** Lädt das Gemerkte einmal; was der Nutzer schon gewählt hat, gilt davor. */
  function follow(): void {
    if (following) return
    following = true
    api.workflow
      .backlogCollapsed()
      .then((stored) => {
        sections.value = { ...stored, ...sections.value }
      })
      .catch((error: unknown) => reportError('Eingeklappte Abschnitte lesen', error))
  }

  /** Die eingeklappten Abschnitte einer Umgebung; ohne Wahl ist alles offen. */
  function collapsedOf(environment: string | undefined): BacklogSection[] {
    return sections.value[environment ?? ''] ?? []
  }

  /** Klappt einen Abschnitt auf oder zu und merkt es für die Umgebung. */
  function toggle(environment: string | undefined, section: BacklogSection): void {
    const next = toggled(collapsedOf(environment), section)
    sections.value = { ...sections.value, [environment ?? '']: next }
    if (environment) api.workflow.setBacklogCollapsed({ environment, sections: next })
  }

  return { follow, collapsedOf, toggle }
})
