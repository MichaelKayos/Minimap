import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { provideCanvasContext, type CanvasContext } from '@src/renderer/src/composables/use-canvas-context'

const provided = vi.hoisted(() => ({ value: undefined as unknown }))
vi.mock('vue', async (original) => ({
  ...(await original<typeof import('vue')>()),
  provide: (_key: unknown, value: unknown) => (provided.value = value)
}))

let api: FakeApi
beforeEach(() => {
  api = useFakeApi(createFakeApi())
})

describe('provideCanvasContext: Kontext der Knoten (infrastructure/27)', () => {
  it('eine Datei öffnet im Standardprogramm; der Hinweis zeigt es und dann den Grund', async () => {
    let finish!: (reason: string | null) => void
    api.preview.openFile.mockReturnValue(new Promise<string | null>((resolve) => (finish = resolve)))
    const { openBanner } = provideCanvasContext({ theme: 'dark', uid: 'u1' } as Omit<CanvasContext, 'openFile'>)
    const context = provided.value as CanvasContext
    expect(context.uid).toBe('u1')
    expect(openBanner.value).toBeUndefined()
    context.openFile('a.pdf')
    expect(api.preview.openFile).toHaveBeenCalledWith('a.pdf')
    expect(openBanner.value).toMatchObject({ role: 'status', busy: true })
    finish('kein Programm')
    await vi.waitFor(() => expect(openBanner.value).toMatchObject({ role: 'alert' }))
  })
})
