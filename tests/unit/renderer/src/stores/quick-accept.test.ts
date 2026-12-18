import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { quickActions } from '@src/renderer/src/stores/quick-accept'
import type { Receipt } from '@src/renderer/src/stores/review-actions'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflow } from '@src/shared/contract/workflow'
import { ticket } from '../components/workflow/workflow-fixture'

const item = ticket('02', { stage: 'verify' })
const request = { path: item.path, hash: item.hash, worktree: '/wt', head: 'b'.repeat(40), runs: ['ok'] }
let api: ReturnType<typeof createFakeApi>
let stop: () => void
function setup() {
  const receipts = new Map<string, Receipt>()
  const busy = new Set<string>()
  const scope = effectScope()
  const actions = scope.run(() => quickActions(receipts, busy))!
  stop = () => scope.stop()
  return { receipts, busy, actions }
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  api = useFakeApi(createFakeApi())
  setActivePinia(createPinia())
  api.answer(workflow.quickAccept, () => ({
    ticket: { ...item, status: 'resolved' },
    token: crypto.randomUUID(),
    expiresAt: Date.now() + 15000
  }))
})
afterEach(() => {
  stop?.()
  vi.useRealTimers()
})

it('nimmt schnell ab, quittiert das Ticket und macht die Abnahme innerhalb der Frist rückgängig', async () => {
  const { receipts, busy, actions } = setup()
  api.answer(workflow.undoQuick, () => ({ ticket: item }))
  expect(await actions.quick(request, 'abc')).toBe(true)
  expect(receipts.get(item.path)).toMatchObject({ kind: 'accept', quick: true, stand: 'abc' })
  expect(busy.size).toBe(0)
  expect(actions.undoable.value).toMatchObject({ path: item.path, title: '#02 T02' })
  expect(await actions.undoQuick()).toBe(true)
  expect(receipts.has(item.path)).toBe(false)
  expect(actions.undoable.value).toBeUndefined()
})

it('bietet nach Ablauf der Frist keine Rücknahme mehr an', async () => {
  const { actions } = setup()
  await actions.quick(request, '')
  vi.advanceTimersByTime(15000)
  expect(actions.undoable.value).toBeUndefined()
  expect(await actions.undoQuick()).toBe(false)
  expect(api.workflow.undoQuick).not.toHaveBeenCalled()
})

it('quittiert bei einer Ablehnung nichts und startet für ein beschäftigtes Ticket keinen zweiten Aufruf', async () => {
  const { receipts, busy, actions } = setup()
  api.answer(workflow.quickAccept, () => ({ reason: 'changed' }))
  expect(await actions.quick(request, '')).toBe(false)
  expect(receipts.size).toBe(0)
  busy.add(item.path)
  expect(await actions.quick(request, '')).toBe(false)
  expect(api.workflow.quickAccept).toHaveBeenCalledTimes(1)
})

it('meldet den Grund einer abgelehnten Rücknahme und behält die Quittung', async () => {
  const { receipts, actions } = setup()
  api.answer(workflow.undoQuick, () => ({ reason: 'expired' }))
  await actions.quick(request, '')
  expect(await actions.undoQuick()).toBe(false)
  expect(actions.undoReason.value).toBe('expired')
  expect(receipts.has(item.path)).toBe(true)
  expect(actions.undoing.value).toBe(false)
})
