import { jsonCosts } from '@src/main/adapters/app-data/cost-profile'
import { describe, expect, it, vi } from 'vitest'
import { costParts } from '@src/main/app/cost-parts'
import type { UsageTranscripts } from '@src/main/ports/usage-transcripts'
import { memoryAppData } from '@tests/fakes/app-data'

describe('Kostenbuch im Zusammenbau', () => {
  it('liest die Transkripte der Umgebung samt bestehender und entfernter Worktrees, mit Zeitzone und Pfadregeln', async () => {
    const read = vi.fn<UsageTranscripts['read']>(async () => ({ sessions: {} }))
    const { book } = costParts(
      { usageTranscripts: { read }, platform: { id: 'win32' } },
      {
        costProfile: jsonCosts(memoryAppData().appData, 'posix'),
        worktrees: { rootsOf: () => ['C:\\demo.worktrees\\a'], removedOf: () => ['C:\\demo.worktrees\\alt'] },
        log: { info: vi.fn(), warn: vi.fn() }
      }
    )
    await book.refresh('C:\\demo')
    expect(read.mock.calls[0]![0]).toMatchObject({
      environment: 'C:\\demo',
      worktrees: ['C:\\demo.worktrees\\a', 'C:\\demo.worktrees\\alt'],
      platform: 'win32',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
    })
  })
})
