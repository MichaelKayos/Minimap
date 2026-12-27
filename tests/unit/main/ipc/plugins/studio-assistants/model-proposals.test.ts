/** Vorschläge für das Modell laufen im Standardkonto des Ordners (mehrere-konten/08). */
import { expect, it, vi } from 'vitest'
import { proposeModel } from '@src/main/ipc/plugins/studio-assistants/model-proposals'
import { absolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'

const root = absolutePath('/projekt')
function setup(standard: string | undefined) {
  const reviews = new Map(['claude', 'claude:arbeit'].map((id) => [id, vi.fn(async () => ({ value: '[]' }))]))
  const allows = vi.fn(() => true)
  const parts = {
    providers: { resolve: (id: string) => ({ native: { review: reviews.get(id) } }) },
    policy: { allows },
    accounts: { of: () => standard },
    lease: async (_id: string, work: () => Promise<unknown>) => work(),
    dialog: { message: async () => 1 }
  } as unknown as Parameters<typeof proposeModel>[0]
  const propose = () =>
    proposeModel(
      parts,
      fakePage(1),
      root,
      { idea: 'Idee', revision: 1, types: [] },
      new AbortController().signal,
      () => true
    )
  return {
    propose,
    allows,
    asked: () => [...reviews].filter(([, review]) => review.mock.calls.length).map(([id]) => id)
  }
}

it('fragt nur das Standardkonto und prüft die Regel für dieses', async () => {
  const { propose, allows, asked } = setup('claude:arbeit')
  await propose()
  expect(asked()).toEqual(['claude:arbeit'])
  expect(allows).toHaveBeenCalledWith(root, expect.objectContaining({ instanceId: 'claude:arbeit' }))
})

it.each(['claude:weg', undefined])('weicht nicht aus, wenn es fehlt (%s)', async (standard) => {
  const { propose, asked } = setup(standard)
  expect(await propose()).toEqual({ reason: 'unavailable' })
  expect(asked()).toEqual([])
})
