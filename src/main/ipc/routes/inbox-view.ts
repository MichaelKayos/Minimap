import { readInboxMemory } from '../../agent-inbox'
import type { AbsolutePath } from '../../../shared/brands'
import { inbox } from '../../../shared/contract/inbox'
import { changeMemory, initialMemory, type MemoryChange } from '../../../shared/agent-inbox/view-memory'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'

/** Ansichten bleiben fensterlokal, Lesestand und Anheftungen teilen sich alle Fenster am selben Stamm. */
export function inboxViewRoutes(
  rootOf: (page: Connection) => AbsolutePath | undefined | Promise<AbsolutePath | undefined>,
  registry: Partial<Pick<WindowRegistry, 'environmentPages'>>,
  data?: AppData
) {
  return {
    async viewMemory(_input: unknown, sender: Connection) {
      const path = await rootOf(sender)
      if (!path || !data) return initialMemory()
      try {
        return readInboxMemory(data, path)
      } catch {
        return initialMemory()
      }
    },
    async updateView(change: MemoryChange, sender: Connection) {
      const path = await rootOf(sender)
      if (!path || !data || sender.isClosed()) return false
      try {
        const next = changeMemory(readInboxMemory(data, path), change)
        data.setKey(APP_FILES.inboxView, path, next)
        if (
          change.kind === 'read' ||
          change.kind === 'pin' ||
          change.kind === 'notices' ||
          change.kind === 'labels' ||
          change.kind === 'saved' ||
          change.kind === 'archiveDays'
        ) {
          for (const { page } of registry.environmentPages?.() ?? []) {
            if (page.id !== sender.id && (await rootOf(page)) === path && !page.isClosed())
              publish(page, inbox.viewChanged, change)
          }
        }
        return true
      } catch {
        return false
      }
    }
  }
}
