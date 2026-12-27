import { describe, expect, it } from 'vitest'
import { sameWorkflow } from '@src/main/workflow/same-workflow'
import type { WorkflowSnapshot } from '@src/shared/workflow/model'
import { feature, ticket } from '../../builders'

const board: WorkflowSnapshot = {
  root: '.scratch',
  features: [],
  tickets: [ticket({ path: '.scratch/f/issues/02-t.md', worktree: '/wt/f-02' })],
  unreadable: [],
  doneInMain: []
}

describe('Gleicher Stand des Boards', () => {
  it('ist mit denselben Ticket-Objekten derselbe', () => {
    expect(sameWorkflow(board, { ...board })).toBe(true)
  })

  it('ist ein anderer, wenn ein Feature zu „Ohne Feature“ wird (releases/09)', () => {
    const [before, after] = [feature(), feature({ withoutFeature: true })]
    expect(sameWorkflow({ ...board, features: [before] }, { ...board, features: [after] })).toBe(false)
  })

  it('ist ein anderer, wenn ein Ticket mit Worktree im Hauptordner geschlossen wird (always-on-agents Q50)', () => {
    expect(sameWorkflow(board, { ...board, doneInMain: ['.scratch/f/issues/02-t.md'] })).toBe(false)
  })
})
