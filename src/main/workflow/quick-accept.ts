import { randomUUID } from 'node:crypto'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { FileReason } from '../../shared/file-problem'
import type { Ticket } from '../../shared/workflow/model'
import { readTicket } from '../../shared/workflow/markdown'
import { copyOfTicket } from './worktree-board'
import { updateTicket } from './write-ticket'
import type { BoardWrite } from './board'

interface Previous {
  token: string
  expiresAt: number
  environment: AbsolutePath
  ticket: Ticket
  text: string
}
const confirm = { reason: 'confirm' } as const
const changed = { reason: 'changed' } as const
const expired = { reason: 'expired' } as const
const failed = { reason: 'failed' } as const

function failure(reason: FileReason) {
  return reason === 'changed' || reason === 'missing' ? changed : failed
}

/** Genau eine Rücknahme je Fenster. Der Vorzustand verlässt den Hauptprozess nie. */
export function quickAcceptance() {
  let previous: Previous | undefined
  async function accept(
    board: BoardWrite,
    path: EntryPath,
    hash: string,
    allowed: (ticket: Ticket) => Promise<boolean>
  ) {
    let text: string | undefined
    const action = { kind: 'accept' } as const
    const write = await updateTicket(
      board,
      path,
      hash,
      { kind: 'review', action, date: '', notes: [] },
      async (ticket, _, before) => {
        if (!(await allowed(ticket))) return false
        text = before
        return true
      }
    )
    if (write.kind === 'changed') return changed
    if (write.kind === 'refused') return confirm
    if (write.kind !== 'saved' || text === undefined) return failed
    const token = randomUUID()
    const expiresAt = Date.now() + 15000
    previous = { token, expiresAt, environment: board.environmentPath, ticket: write.ticket, text }
    return { ticket: write.ticket, token, expiresAt }
  }
  async function restore(board: BoardWrite, item: Previous) {
    const { ticket, text } = item
    const copy = await copyOfTicket(board.state, board.files, item.environment, ticket.path)
    if (copy !== ticket.worktree) return changed
    const valid = () => previous === item && Date.now() < item.expiresAt
    const result = await board.files.update(copy ?? item.environment, ticket.path, () => (valid() ? text : undefined), {
      expect: { version: ticket.hash }
    })
    if ('reason' in result) return failure(result.reason)
    if (!result.written) return expired
    if (previous === item) previous = undefined
    const restored = readTicket(ticket.path, result.text, result.version)
    if (!restored) return failed
    return { ticket: copy ? { ...restored, worktree: copy } : restored }
  }
  async function undo(board: BoardWrite, token: string) {
    const item = previous
    if (!item || item.token !== token || item.expiresAt <= Date.now() || board.environmentPath !== item.environment)
      return expired
    return restore(board, item)
  }
  return { accept, undo }
}
