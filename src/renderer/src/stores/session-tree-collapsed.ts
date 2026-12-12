import { defineStore } from 'pinia'
import { ref } from 'vue'
import { SESSION_TREE_COLLAPSED_MAX } from '../../../shared/settings'
import { useSettingsStore } from './settings'

/**
 * Die zugeklappten Zeilen des Session-Baums je Umgebung, gemerkt in den Einstellungen
 * (`sessionTreeCollapsed`), damit der Baum nach einem Neustart so aussieht wie zuvor.
 * Ohne Umgebung gilt die Wahl nur, solange das Fenster offen ist. Beendete Sessions
 * räumen sich nicht selbst weg: Es bleiben die jüngsten `SESSION_TREE_COLLAPSED_MAX`.
 */
export const useSessionTreeCollapsedStore = defineStore('session-tree-collapsed', () => {
  const settings = useSettingsStore()
  /** Die Wahl ohne Umgebung. */
  const withoutEnvironment = ref<readonly string[]>([])

  /** Die zugeklappten Zeilen einer Umgebung; ohne Wahl ist alles offen. */
  function collapsedOf(environment: string | undefined): ReadonlySet<string> {
    return new Set(environment ? (settings.values.sessionTreeCollapsed[environment] ?? []) : withoutEnvironment.value)
  }

  /** Merkt die zugeklappten Zeilen für die Umgebung, die jüngsten zuletzt. */
  function setCollapsed(environment: string | undefined, keys: ReadonlySet<string>): void {
    const next = [...keys].slice(-SESSION_TREE_COLLAPSED_MAX)
    if (!environment) withoutEnvironment.value = next
    else settings.set('sessionTreeCollapsed', { ...settings.values.sessionTreeCollapsed, [environment]: next })
  }

  return { collapsedOf, setCollapsed }
})
