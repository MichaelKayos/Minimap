import { noStoredTabs } from '../../../shared/browser'
import { browser } from '../../../shared/contract/browser'
import type { GuestTabs } from '../../chat-preview'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

/** Die Browser-Tabs des Studios (design-studio/09); jeder Aufruf gilt nur für Tabs des eigenen Fensters. */
export function routeBrowser(
  router: AppRouter,
  studio: GuestTabs,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  activeRule?: (root: import('../../../shared/brands').AbsolutePath) => Promise<number | undefined>
) {
  return router.area(browser, {
    restore: (_input, sender) => {
      const root = registry.environmentOf(sender)?.path
      return root ? studio.restore(root) : noStoredTabs()
    },
    save: (stored, sender) => {
      const root = registry.environmentOf(sender)?.path
      return root ? studio.save(root, stored) : false
    },
    openTab: (tab, sender) => studio.openTab(sender, tab),
    discardCapture: ({ captureId }, sender) => {
      const root = registry.environmentOf(sender)?.path
      if (root) void studio.discardCapture(root, captureId)
    },
    navigate: ({ tabId, action }, sender) => studio.navigate(sender, tabId, action),
    history: ({ tabId, direction }, sender) => studio.history(sender, tabId, direction),
    closeTab: ({ tabId }, sender) => studio.closeTab(sender, tabId),
    reportBounds: ({ tabId, ...geometry }, sender) => studio.place(sender, tabId, geometry),
    freeze: ({ tabId }, sender) => studio.freeze(sender, tabId),
    hide: ({ tabId, frozenId }, sender) => studio.hide(sender, tabId, frozenId),
    thaw: ({ tabId }, sender) => studio.thaw(sender, tabId),
    hover: (at, sender) => studio.hover(sender, at),
    pick: (at, sender) => studio.pick(sender, at),
    pickNode: (node, sender) => studio.pickNode(sender, node),
    candidates: (document, sender) => studio.candidates(sender, document),
    reanchor: async (input, sender) => {
      const root = registry.environmentOf(sender)?.path
      const gap = root && activeRule ? await activeRule(root) : undefined
      if (registry.environmentOf(sender)?.path !== root) return { reason: 'gone' as const }
      return studio.reanchor(sender, gap !== undefined ? { ...input, gap } : input)
    },
    capture: async (area, sender) => {
      const root = registry.environmentOf(sender)?.path
      return root ? studio.capture(sender, root, area) : { reason: 'unavailable' as const }
    }
  })
}
