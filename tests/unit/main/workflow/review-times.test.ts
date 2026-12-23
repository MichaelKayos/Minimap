import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { it, expect, vi } from 'vitest'
import { snapshot, ticket } from '@tests/unit/builders'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { absolutePath } from '@src/shared/brands'
import { reviewTimes } from '@src/main/workflow/review-times'
import { workflowDefaults } from '@src/main/workflow/config-store'
const root = absolutePath('/test')
const item = ticket({ stage: 'verify', worktree: '/copy' })
it('nimmt beim ersten Lesen das Dateidatum in der Kopie, behält es über einen Neustart und misst einen Wiedereintritt neu', async () => {
  const files = memoryFiles({ [item.path]: 'A' })
  const { appData } = memoryAppData()
  const stat = vi
    .spyOn(files, 'stat')
    .mockResolvedValue({ kind: 'file', identity: '1', stamp: '1', writable: true, executable: false, modifiedAt: 200 })
  const read = (now: number, stage = 'verify') =>
    reviewTimes(
      files,
      jsonReviews(appData),
      root,
      snapshot({ tickets: [{ ...item, stage }] }),
      workflowDefaults('de'),
      now
    )
  expect(await read(300)).toEqual({ [item.path]: 200 })
  expect(stat).toHaveBeenCalledWith('/copy', item.path)
  expect(await read(400)).toEqual({ [item.path]: 200 })
  expect(await read(500, 'build')).toEqual({})
  expect(await read(600)).toEqual({ [item.path]: 600 })
  expect(stat).toHaveBeenCalledOnce()
})
