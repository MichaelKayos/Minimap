/**
 * Anfragen des lokalen MCP-Zugangs (M15, Ticket 69). Es zählt nur der Ordner des Fensters; die
 * Oberfläche nennt Session, Bindung und Stand. Ob die Session ein Terminal dieses Ordners ist, wie
 * sie heißt und wer sie ist, entscheidet das Gateway. Nach einer erteilten Freigabe prüfen offene
 * Rechteansichten neu.
 */
import { workContextMcp as entries } from '../../../shared/contract/work-context-mcp'
import { workContexts } from '../../../shared/contract/work-contexts'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { McpAccess } from '../../work-contexts'
import type { Connection } from '../../ports/connection'
import type { AppRouter } from '../sender'

export function routeWorkContextMcp(
  router: AppRouter,
  access: Pick<McpAccess, 'list' | 'activate' | 'revoke' | 'grant' | 'available'>,
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
): Disposable {
  /** Der Ordner des Fensters; ohne ihn antwortet das Gateway mit `no-environment`. */
  const at = (sender: Connection) => registry.environmentOf(sender)?.path
  return router.area(entries, {
    bindings: (_input, sender) => access.list(at(sender)),
    available: () => access.available(),
    activate: ({ session }, sender) => access.activate(at(sender), session),
    revoke: ({ binding }, sender) => access.revoke(at(sender), binding),
    grant: async ({ id, binding, use }, sender) => {
      const reply = await access.grant(at(sender), id, binding, use)
      if ('value' in reply)
        for (const { page } of registry.environmentPages())
          publish(page, workContexts.accessChanged, { id, at: Date.now() })
      return reply
    }
  })
}
