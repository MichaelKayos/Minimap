import { menuEntries, shellMenuCommands } from '../../../shared/commands'
import { api } from '../app/api'
import { toMenuItems } from '../menus/menu-items'
import { useDialogsStore } from '../stores/dialogs'
import { useRightSidebarStore } from '../stores/right-sidebar'
import { useShellsStore } from '../stores/shells'
import { useShowAlone } from './use-show-alone'
import { useMessages } from './use-i18n'

export function useShellMenu() {
  const dialogs = useDialogsStore()
  const sidebar = useRightSidebarStore()
  const shells = useShellsStore()
  const t = useMessages()
  const { openShellInNewTab } = useShowAlone()

  return (id: string, beforeRename?: () => void) => {
    const shell = shells.byId(id)
    const state = {
      ended: shell?.state === 'ended' && !shell.agent,
      restartBlocked: shell?.end?.kind === 'restart-blocked',
      locked: shells.isLocked(id),
      canMoveToSidebar: sidebar.canMoveShell(id)
    }
    return toMenuItems(menuEntries(shellMenuCommands, t.value, state, api.host.id), {
      'shell-rename': () => {
        beforeRename?.()
        dialogs.show({ kind: 'rename-shell', shellId: id })
      },
      'shell-reopen': () => shells.reopen(id),
      'shell-new-tab': () => void openShellInNewTab(id),
      'shell-right-sidebar': () => sidebar.showShell(id),
      'shell-close': () => void shells.close(id)
    })
  }
}
