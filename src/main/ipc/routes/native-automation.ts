import type { AutomationStore } from '../../ports/automation-store'
import type { AbsolutePath } from '../../../shared/brands'
import { native } from '../../../shared/contract/native'
import { columnOf, openBlockers } from '../../../shared/workflow/board'
import { publish } from '../../page/publish'
import type { BoardConfig } from '../../ports/board-config'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { WindowRegistry } from '../../ports/window-registry'
import { createNativeAutomations, type NativeSessions } from '../../sessions'
import { workflowState, type Board } from '../../workflow'

interface Parts {
  nativeSessions: NativeSessions
  automations: AutomationStore
  boardConfig: BoardConfig
  files: EnvironmentFiles
  registry: Pick<WindowRegistry, 'environmentPages'>
  board: { state: Pick<Board['state'], 'readWorkflow'> }
}
export function scheduledChecks(parts: Parts) {
  const pages = (root: AbsolutePath) =>
    parts.registry.environmentPages().filter(({ environment, page }) => environment.path === root && !page.isClosed())
  return createNativeAutomations({
    sessions: parts.nativeSessions,
    store: parts.automations,
    active: (root) => pages(root).length > 0,
    notify(root, notice) {
      for (const { page } of pages(root)) publish(page, native.automationNotice, notice)
    },
    async ready(cwd) {
      const { config } = await workflowState(parts, cwd)
      const board = await parts.board.state.readWorkflow(parts.files, cwd, config.root)
      if (board.problem) return { reason: 'unavailable' }
      const ready = board.tickets.filter(
        (item) =>
          item.status === 'ready-for-agent' &&
          columnOf(item, config) === config.mapping['ready-for-agent'] &&
          !openBlockers(item, board.tickets, board.doneInMain ?? []).length
      )
      const items = ready
        .slice(0, 30)
        .map((ticket) => (ticket.path + ' · ' + ticket.title).replace(/[\p{Cc}\p{Cf}]/gu, ' ').slice(0, 500))
      return { value: { items, partial: ready.length > items.length || board.unreadable.length > 0 } }
    }
  })
}
