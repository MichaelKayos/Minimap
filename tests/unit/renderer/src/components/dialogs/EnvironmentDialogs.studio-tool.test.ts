/** Start aus dem Studio: die Anfrage trägt `studio`, damit der Hauptprozess das Werkzeug mitgibt (design-studio/24). */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import EnvironmentDialogs from '@src/renderer/src/components/dialogs/EnvironmentDialogs.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const request = { folder: '', name: 'Prototyp', prompt: 'Baue ihn' }

async function startWith(prototype: string | undefined) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const start = vi.spyOn(useWorktreesStore(), 'start').mockResolvedValue(undefined as never)
  const { wrapper } = mountWithApp(EnvironmentDialogs, {
    pinia,
    stubs: { NewSessionDialog: true }
  })
  mounted = wrapper
  useDialogsStore().show({
    kind: 'new-session',
    preset: { name: 'Prototyp', prompt: 'Baue ihn', ...(prototype && { prototype }) }
  })
  await flushPromises()
  wrapper.findComponent({ name: 'NewSessionDialog' }).vm.$emit('start', request)
  await flushPromises()
  return start
}

describe('Neue Session aus dem Studio (design-studio/24)', () => {
  it('für einen Prototyp mit `studio`', async () => {
    const start = await startWith('pr-01m9k00000000000aa')
    expect(start.mock.calls[0]?.[0]).toEqual({
      ...request,
      studio: true,
      studioLaunch: { id: expect.any(String), prototype: 'pr-01m9k00000000000aa', expected: null, create: false }
    })
  })

  it('sonst ohne', async () => {
    const start = await startWith(undefined)
    expect(start.mock.calls[0]?.[0]).toEqual(request)
  })
})
