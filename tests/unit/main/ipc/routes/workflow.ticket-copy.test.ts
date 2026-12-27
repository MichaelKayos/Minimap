import { workflowStores } from '@tests/fakes/workflow-profile'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { workflow } from '@src/shared/contract/workflow'
import { routeWorkflow, type WorkflowParts } from '@src/main/ipc/routes/workflow'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { routeHarness, type RouteHarness } from '@tests/support/route-harness'

// Vorschau der Worktree-Kopie eines Tickets (worktree-management/23): Welche Datei, bestimmt der Hauptprozess.
const files = memoryFiles({})
const mocks = vi.hoisted(() => ({
  copyOfTicket: vi.fn(),
  showPreview: vi.fn(),
  /** Gilt die Anfrage nach dem Suchen noch? Sonst meldete das Feld inzwischen anderes. */
  current: vi.fn(() => true)
}))
vi.mock('@src/main/workflow/worktree-board', () => ({ copyOfTicket: mocks.copyOfTicket }))

const TICKET = '.scratch/board/issues/12-karte.md'
const slot = 'p3'
const sender = { kind: 'window', environment: '/ost' } as unknown as Page
const board = { state: {}, watch: {} }
let route: RouteHarness<Page>

beforeEach(() => {
  vi.clearAllMocks()
  const parts = {
    ...workflowStores(),
    files,
    board,
    registry: {
      environmentOf: (page: { environment?: string }) =>
        page.environment ? { path: page.environment, name: '' } : null
    },
    previews: { showPreview: mocks.showPreview, begin: () => mocks.current }
  } as unknown as WorkflowParts
  route = routeHarness<Page>((router) => routeWorkflow(router, parts))
})

describe('workflow.showTicketCopy', () => {
  it('zeigt die Datei aus dem Ordner der geltenden Fassung und nennt ihn', async () => {
    mocks.copyOfTicket.mockResolvedValueOnce('/ost.worktrees/board')
    expect(await route.call(workflow.showTicketCopy, { slot, path: TICKET }, sender)).toEqual({
      kind: 'shown',
      worktree: '/ost.worktrees/board'
    })
    expect(mocks.copyOfTicket).toHaveBeenCalledWith(board.state, files, '/ost', TICKET)
    // Der Worktree ist die Wurzel des Lesens: Der Datei-Port prüft, dass die Datei darin liegt.
    expect(mocks.showPreview).toHaveBeenCalledWith('/ost.worktrees/board', slot, TICKET, sender)
  })

  it('gilt keine Kopie mehr, liest es nichts und sagt `main`; ein alter Wächter des Feldes endet', async () => {
    mocks.copyOfTicket.mockResolvedValueOnce(undefined)
    expect(await route.call(workflow.showTicketCopy, { slot, path: TICKET }, sender)).toEqual({ kind: 'main' })
    expect(mocks.showPreview).toHaveBeenCalledTimes(1)
    expect(mocks.showPreview).toHaveBeenCalledWith('/ost', slot, undefined, sender)
  })

  it('meldet das Feld während des Suchens anderes, startet es keinen Wächter', async () => {
    mocks.copyOfTicket.mockResolvedValueOnce('/ost.worktrees/board')
    mocks.current.mockReturnValueOnce(false)
    expect(await route.call(workflow.showTicketCopy, { slot, path: TICKET }, sender)).toEqual({ kind: 'stale' })
    expect(mocks.showPreview).not.toHaveBeenCalled()
  })
})
