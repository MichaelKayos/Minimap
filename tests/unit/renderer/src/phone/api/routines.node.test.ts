/** Eine Quittung gilt auch dann, wenn der neue Stand danach nicht beim Handy ankommt. */
import { expect, it, vi } from 'vitest'
import type { Answer } from '@src/renderer/src/phone/api/client'
import { routineOrders } from '@src/renderer/src/phone/api/routines'
import { remotePaths } from '@src/shared/remote'

const order = { project: crypto.randomUUID(), action: { kind: 'run', id: crypto.randomUUID(), revision: 1 } } as const
const rows = { status: 200, text: JSON.stringify({ rows: [] }) }
const confirmed = { status: 204, text: '' }
const offline = { reason: 'offline' } as const

function setup(...answers: Answer[]) {
  const send = vi.fn(async (_path: string, _body?: unknown) => answers.shift()!)
  return { send, run: routineOrders(send) }
}

it('vergibt nach bestätigtem Start trotz ausgefallener Liste eine neue Kennung', async () => {
  const { send, run } = setup(confirmed, offline, confirmed, rows)
  expect(await run(order)).toEqual({ reason: 'confirmed' })
  expect(await run(order)).toEqual({ rows: [] })
  const start = [remotePaths.routines, { ...order, request: expect.any(String) }]
  const list = [remotePaths.routines, { project: order.project, action: { kind: 'list' } }]
  expect(send.mock.calls).toEqual([start, list, start, list])
  expect(send.mock.calls[2]![1]).not.toEqual(send.mock.calls[0]![1])
})

it('wertet auch eine direkt gelieferte Liste als Quittung', async () => {
  const { send, run } = setup(rows, rows)
  expect(await run(order)).toEqual({ rows: [] })
  expect(await run(order)).toEqual({ rows: [] })
  expect(send.mock.calls).toHaveLength(2)
  expect(send.mock.calls[1]![1]).not.toEqual(send.mock.calls[0]![1])
})

it('behält nach ungewissem Start die Kennung auch über eine Listenabfrage hinweg', async () => {
  const { send, run } = setup(offline, offline, rows, confirmed, rows)
  expect(await run(order)).toEqual({ reason: 'uncertain' })
  expect(await run({ project: order.project, action: { kind: 'list' } })).toEqual({ rows: [] })
  expect(await run(order)).toEqual({ rows: [] })
  expect(send.mock.calls[1]![0]).toBe(remotePaths.outcome)
  expect(send.mock.calls[3]).toEqual(send.mock.calls[0])
})
