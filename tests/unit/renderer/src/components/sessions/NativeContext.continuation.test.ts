import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import NativeContext from '@src/renderer/src/components/sessions/NativeContext.vue'

// Das Kontext-Popover bietet „In neuem Chat fortsetzen“ immer an, mit und ohne Fähigkeiten des
// Anbieters (M15, Ticket 70; D41, 38.02); eine native Verdichtung ist keine Voraussetzung.

const snapshot = parse(nativeSnapshot, {
  sessionId: 'ec678d71-042f-4024-ad50-21a833240cd1',
  phase: 'ended',
  sequence: 3,
  accountId: 'origin',
  providerId: 'codex',
  threadId: 'source',
  lastRun: null
})
const capabilities = {
  version: '1',
  models: [{ id: 'm', efforts: [], defaultEffort: null }],
  profiles: ['read-only'],
  features: {}
} as unknown as NativeCapabilities

const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
  vi.restoreAllMocks()
})

it.each([
  ['ohne Fähigkeiten', undefined],
  ['mit Fähigkeiten', capabilities]
])('bietet die Fortsetzung %s an und öffnet erst auf Klick den Dialog', async (_name, offered) => {
  const { wrapper, api } = mountWithApp(NativeContext, {
    attach: true,
    language: 'de',
    props: { snapshot, draft: newDraft(), cwd: '/repo', capabilities: offered },
    api: { native: { start: vi.fn(), open: vi.fn() } }
  })
  mounted.push(wrapper)
  await wrapper.find('button.context').trigger('click')
  await flushPromises()
  const action = wrapper.find('button.continue')
  expect(action.text()).toBe('In neuem Chat fortsetzen')
  expect(action.attributes('disabled')).toBeUndefined()
  await action.trigger('click')
  // Der Dialog lädt nach; das erste Laden braucht etwas länger.
  await vi.waitFor(() => expect(wrapper.find('.continuation').exists()).toBe(true), { timeout: 5000 })
  expect(api.native.open).not.toHaveBeenCalled()
  expect(api.native.start).not.toHaveBeenCalled()
})
