/** Vorschläge für das Modell laufen im Standardkonto des Ordners (mehrere-konten/08). */
import { expect, it, vi } from 'vitest'
import { proposeModel } from '@src/main/ipc/plugins/studio-assistants/model-proposals'
import { testSessionRegister } from '@tests/fakes/session-service'
import { isolatedAssistants } from '@src/main/sessions'
import { absolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'

const root = absolutePath('/projekt')
function setup(standard: string | undefined) {
  const reviews = new Map(['claude', 'claude:arbeit'].map((id) => [id, vi.fn(async () => ({ value: '[]' }))]))
  const allows = vi.fn(() => true)
  const register = testSessionRegister(
    { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) },
    { error: vi.fn() }
  )
  const parts = {
    isolatedAssistants: isolatedAssistants(register, (id) => {
      const review = reviews.get(id)
      return review && { review }
    }),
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
    register,
    allows,
    asked: () => [...reviews].filter(([, review]) => review.mock.calls.length).map(([id]) => id)
  }
}

it('fragt nur das Standardkonto und prüft die Regel für dieses', async () => {
  const { propose, allows, asked, register } = setup('claude:arbeit')
  expect(await propose()).toEqual({ reason: 'invalid' })
  expect(register.snapshot().records).toMatchObject([
    { backend: { provider: 'claude:arbeit' }, origin: { singleTurn: 'assistant' }, reason: 'failed' }
  ])
  expect(asked()).toEqual(['claude:arbeit'])
  expect(allows).toHaveBeenCalledWith(root, expect.objectContaining({ instanceId: 'claude:arbeit' }))
})

it.each(['claude:weg', undefined])('weicht nicht aus, wenn es fehlt (%s)', async (standard) => {
  const { propose, asked } = setup(standard)
  expect(await propose()).toEqual({ reason: 'unavailable' })
  expect(asked()).toEqual([])
})
