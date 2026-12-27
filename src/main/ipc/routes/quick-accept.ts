import type { AbsolutePath } from '../../../shared/brands'
import type { QuickRequest } from '../../../shared/contract/workflow-review'
import type { Connection } from '../../ports/connection'
import {
  quickAcceptance,
  verifiedQuick,
  type BoardWrite,
  type createReviewNotes,
  type createSerially
} from '../../workflow'
import type { WorkflowParts } from './workflow'

/** Schnelle Abnahme und ihre Rücknahme, je Fenster eine. Die Prüfung steht in `verifiedQuick`. */
export function quickRoutes(
  parts: WorkflowParts,
  notes: ReturnType<typeof createReviewNotes>,
  serial: ReturnType<typeof createSerially>,
  rootOf: (page: Connection) => Promise<AbsolutePath | undefined>,
  build: (parts: WorkflowParts, base: AbsolutePath) => Promise<BoardWrite>
) {
  const records = new WeakMap<Connection, ReturnType<typeof quickAcceptance>>()
  const confirm = { reason: 'confirm' } as const
  return {
    async quickAccept(input: QuickRequest, sender: Connection) {
      const environment = parts.registry.environmentOf(sender)?.path
      const root = await rootOf(sender)
      if (!environment || !root) return confirm
      const board = await build(parts, environment)
      const service = records.get(sender) ?? quickAcceptance()
      records.set(sender, service)
      const reply = await serial(JSON.stringify([root, input.path]), () =>
        service.accept(board, input.path, input.hash, (ticket) =>
          verifiedQuick({ parts, board, sender, root, ticket, input }, notes).catch(() => false)
        )
      )
      if ('ticket' in reply) parts.board.watch.refreshWorkflow(sender)
      return reply
    },
    async undoQuick(token: string, sender: Connection) {
      const service = records.get(sender)
      const root = parts.registry.environmentOf(sender)?.path
      if (!service || !root) return { reason: 'expired' } as const
      const reply = await service.undo(await build(parts, root), token)
      if ('ticket' in reply) parts.board.watch.refreshWorkflow(sender)
      return reply
    }
  }
}
