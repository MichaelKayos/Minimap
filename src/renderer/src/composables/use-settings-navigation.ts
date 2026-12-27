/**
 * Was Seite und Gliederung der Einstellungen gemeinsam von den Stores brauchen (app-rahmen/84): ob die Gliederung in
 * der Seitenleiste zu sehen ist (sonst stehen Filter und Auswahlfeld oben auf der Seite) und welche Gruppen es gibt
 * (die Inbox nur, solange ihre Erweiterung läuft). Die Entscheidungen stehen in `settings/settings-sections.ts`.
 */
import { computed, type ComputedRef } from 'vue'
import { outlineVisible, shownGroups, type SettingsGroupId } from '../settings/settings-sections'
import { useDocumentFocusStore } from '../stores/document-focus'
import { useDrawerStore } from '../stores/drawer'
import { useSidebarStore } from '../stores/sidebar'
import { usePluginStates } from './use-plugin-states'

interface SettingsNavigation {
  /** Die Gliederung steht in der Seitenleiste. */
  outline: ComputedRef<boolean>
  groups: ComputedRef<SettingsGroupId[]>
}

export function useSettingsNavigation(): SettingsNavigation {
  const drawer = useDrawerStore()
  const sidebar = useSidebarStore()
  const documentFocus = useDocumentFocusStore()
  const plugins = usePluginStates()
  return {
    outline: computed(() =>
      outlineVisible({
        narrow: drawer.narrow,
        drawerVisible: drawer.visible,
        collapsed: sidebar.collapsed,
        focusMode: documentFocus.active
      })
    ),
    groups: computed(() => shownGroups(plugins.running.value))
  }
}
