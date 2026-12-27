/** Wann ein Feature Vorrang hat (workflows/88): markiert, und noch nicht alle Tickets stehen in der Prüfspalte. */
import { describe, expect, it, vi } from 'vitest'
import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
import { fastlaneFeature, workflowConfigOf } from '@src/main/workflow'
import { absolutePath } from '@src/shared/brands'
import { reviewColumn } from '@src/shared/workflow/board'
import type { WorkflowSnapshot } from '@src/shared/workflow/model'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath('/projects/demo')
const folder = '.scratch/eilig'
const marked = '---\nfastlane: true\n---\n\n# Eilig\n'

function setup(spec: string | undefined, statuses: string[], changes: Partial<WorkflowSnapshot> = {}) {
  const files = memoryFiles(spec === undefined ? {} : { '.scratch/eilig/spec.md': spec })
  const boardConfig = jsonBoardConfig(memoryAppData().appData)
  const parts = { files, boardConfig, board: { read: () => read() } } as unknown as Parameters<
    typeof fastlaneFeature
  >[0]
  /** `review`: In der Prüfspalte dieses Boards. */
  const read = vi.fn(async () => {
    const stage = reviewColumn(await workflowConfigOf(parts, root))?.id
    if (!stage) throw new Error('Prüfspalte fehlt')
    const ticketOf = (status: string) =>
      status === 'review' ? { status: 'ready-for-agent', stage } : { status, stage: '' }
    return {
      tickets: statuses.map((status) => ({ feature: 'eilig', ...ticketOf(status) })),
      unreadable: [],
      ...changes
    }
  })
  return { read, ask: () => fastlaneFeature(parts, root, folder) }
}

describe('Vorrang eines Features', () => {
  it.each([
    ['eines noch offen ist', ['ready-for-agent', 'review'], true],
    ['alle geprüft werden', ['review', 'review'], false],
    ['der Rest geschlossen oder verworfen ist', ['review', 'resolved', 'wontfix'], false]
  ])('gilt nur, solange %s', async (_, statuses, expected) => {
    expect(await setup(marked, statuses).ask()).toBe(expected)
  })

  it('liest ohne Markierung das Board nicht', async () => {
    const { read, ask } = setup('# Ruhig\n', ['ready-for-agent'])
    expect(await ask()).toBe(false)
    expect(read).not.toHaveBeenCalled()
    expect(await setup(undefined, []).ask()).toBe(false)
  })

  it('ist unbekannt, solange ein Ticket nicht lesbar ist', async () => {
    expect(await setup(marked, ['review'], { unreadable: ['.scratch/eilig/issues/09-b.md'] }).ask()).toBeUndefined()
  })
})
