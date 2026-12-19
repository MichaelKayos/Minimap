import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { sid } from '@tests/fakes/session-id'
import { targets } from '@src/shared/provider-settings'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  api.providers.preferences.mockResolvedValue({
    value: {
      primary: targets.chat,
      folder: null,
      last: null,
      remember: true,
      direct: true,
      disabled: [],
      file: null,
      policy: null
    }
  })
  api.providers.targets.mockResolvedValue(Object.values(targets))
})

describe('„Neue Session“ bei nativem Standard (Ticket 58, D47)', () => {
  it('öffnet keinen Dialog, wenn der native Schnellstart übernimmt', async () => {
    const store = useNewSessionStore()
    const native = vi.fn(async () => true)
    store.onNativeQuickStart(native)
    await store.startNewSession()
    expect(native).toHaveBeenCalledOnce()
    expect(useDialogsStore().open).toBeUndefined()
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('kommt der Chat nicht zustande, bleibt es beim Dialog', async () => {
    const store = useNewSessionStore()
    store.onNativeQuickStart(async () => false)
    await store.startNewSession()
    expect(useDialogsStore().open?.kind).toBe('new-session')
  })

  it('beim Hintergrund-Standard (Terminal) fragt er den nativen Schnellstart gar nicht', async () => {
    api.providers.preferences.mockResolvedValue({
      value: {
        primary: targets.background,
        folder: null,
        last: null,
        remember: true,
        direct: true,
        disabled: [],
        file: null,
        policy: null
      }
    })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('hintergrund') })
    const store = useNewSessionStore()
    const native = vi.fn(async () => true)
    store.onNativeQuickStart(native)
    await store.startNewSession()
    expect(native).not.toHaveBeenCalled()
    expect(api.newSession.start).toHaveBeenCalled()
  })
})
