/** Der untere Rand zwischen zwei Freigaben (remote-control/56): Die beantwortete bleibt stehen, bis die nächste kommt. */
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RemoteRequest, RemoteView } from '@src/shared/remote'
import { NEXT_MS, useAsked } from '@src/renderer/src/phone/composables/use-asked'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())
const ask = (requestId: string): RemoteRequest => ({
  requestId,
  actionId: 'a',
  runId: 'r',
  kind: 'command',
  subject: 'npm test',
  canApprove: true
})
const at = (status: RemoteView['status'], ...requests: RemoteRequest[]): RemoteView => ({
  sequence: 1,
  status,
  writable: false,
  control: true,
  requests
})
function asked(decided: boolean) {
  const view = shallowRef<RemoteView | undefined>(at('needs-you', ask('1')))
  const shown = effectScope().run(() => useAsked(view, ref(decided)))!
  const show = async (next: RemoteView) => {
    view.value = next
    await nextTick()
  }
  return { ...shown, show }
}

it('hält die beantwortete Anfrage, bis die nächste da ist', async () => {
  const { request, answered, show } = asked(true)
  await show(at('running'))
  expect(request.value?.requestId).toBe('1')
  expect(answered.value).toBe(true)
  await show(at('needs-you', ask('2')))
  expect(request.value?.requestId).toBe('2')
  expect(answered.value).toBe(false)
})

it('räumt sie nach kurzer Zeit und sofort mit dem Ende des Laufs weg', async () => {
  const late = asked(true)
  await late.show(at('running'))
  await vi.advanceTimersByTimeAsync(NEXT_MS)
  expect(late.request.value).toBeUndefined()
  const ended = asked(true)
  await ended.show(at('running'))
  await ended.show(at('free'))
  expect(ended.request.value).toBeUndefined()
})

it('hält nichts, was jemand anders beantwortet hat', async () => {
  const { request, show } = asked(false)
  await show(at('running'))
  expect(request.value).toBeUndefined()
})
