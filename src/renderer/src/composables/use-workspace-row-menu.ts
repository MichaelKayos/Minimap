import { computed, nextTick, shallowRef } from 'vue'
import { menuEntries, workspaceMenuCommands } from '../../../shared/commands'
import type { StoredLayout } from '../../../shared/contract/stored-layout'
import type { HostInfo } from '../../../shared/host'
import { rowMenuEntry, type WorkspaceMenuEntry, type WorkspacePickerEntry } from '../frame/workspace-switcher'
import { toMenuItems } from '../menus/menu-items'
import { useMessages } from './use-i18n'

type Entry = WorkspaceMenuEntry

interface RowMenu {
  entry: Entry
  opener: HTMLElement
  x: number
  y: number
}

/** Was das Menü einer Zeile auslöst; die Komponente reicht Store, Auswahl und Aktionen herein. */
export interface RowMenuServices {
  host: HostInfo['id']
  /** Die Bibliothek lädt oder schreibt gerade: kein Menü. */
  blocked: () => boolean
  /** Ob die Auswahl noch offen ist; nur dann geht der Fokus zurück an die Zeile. */
  open: () => boolean
  presetLayout: (id: string) => StoredLayout | undefined
  askName: (purpose: 'edit' | 'rename' | 'duplicate', entry: Entry, layout?: StoredLayout) => void
  remove: (entry: Entry) => Promise<void>
}

/**
 * Das Kontextmenü einer gespeicherten Ansicht oder Vorlage in der Auswahl der Workspaces
 * (infrastructure/24): öffnet unter der Zeile, bietet Bearbeiten, Umbenennen, Duplizieren und
 * Entfernen an und gibt beim Schließen mit `focus` den Fokus an die Zeile zurück.
 */
export function useWorkspaceRowMenu(services: RowMenuServices) {
  const t = useMessages()
  const menu = shallowRef<RowMenu>()

  function showMenu(row: WorkspacePickerEntry, opener: HTMLElement): void {
    const entry = rowMenuEntry(row)
    if (!entry || services.blocked()) return
    const box = opener.getBoundingClientRect()
    menu.value = { entry, opener, x: box.left, y: box.bottom }
  }

  function closeMenu(focus: boolean): void {
    const opener = menu.value?.opener
    menu.value = undefined
    if (focus)
      void nextTick(() => {
        if (services.open()) opener?.focus()
      })
  }

  const menuItems = computed(() => {
    const entry = menu.value?.entry
    if (!entry) return []
    return toMenuItems(menuEntries(workspaceMenuCommands, t.value, entry.kind, services.host), {
      'workspace-edit': () => services.askName('edit', entry, services.presetLayout(entry.id)),
      'workspace-rename': () => services.askName('rename', entry),
      'workspace-duplicate': () => services.askName('duplicate', entry),
      'workspace-remove': () => void services.remove(entry)
    })
  })

  return { menu, menuItems, showMenu, closeMenu }
}
