/**
 * Verweis „Bild“ (agenten-zugriff/11): Erst beim Senden nimmt der Hauptprozess den Blick des Fensters auf, aus dem
 * die Nachricht kommt, und gibt ihn als Bild an den Anbieter; ohne Verweis fragt er die Aufnahme nicht.
 */
import { describe, expect, it, vi } from 'vitest'
import type { OwnGlanceReason } from '@src/main/agent-api'
import { native } from '@src/shared/contract/native'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { setup } from './native-harness'

const png = 'data:image/png;base64,iVBORw0KGgo='

function withGlance(shot: { value: string } | { reason: OwnGlanceReason }) {
  const provider = fakeNativeProvider('wait')
  const capabilities = provider.capabilities.bind(provider)
  vi.spyOn(provider, 'capabilities').mockImplementation(async () => {
    const reply = await capabilities()
    if ('reason' in reply) return reply
    const { value } = reply
    return {
      value: {
        ...value,
        models: value.models.map((model) => ({ ...model, images: true })),
        features: { ...value.features, attachments: 'confirmed' as const }
      }
    }
  })
  const glance = vi.fn(async () => shot)
  const parts = setup(
    'wait',
    nativeAppData(),
    undefined,
    undefined,
    undefined,
    fakeNativeFolders(),
    undefined,
    provider,
    undefined,
    glance
  )
  return { ...parts, glance, start: vi.spyOn(provider, 'start') }
}

describe('Verweis „Bild“ an der Route (agenten-zugriff/11)', () => {
  it('nimmt den Blick des sendenden Fensters auf und gibt ihn dem Anbieter als Inhalt des Verweises', async () => {
    const { a, open, call, glance, start } = withGlance({ value: png })
    const draft = await open()
    const reply = await call(native.start, { ...draft, references: [{ kind: 'glance' }] }, a)
    expect(reply).not.toHaveProperty('reason')
    expect(glance).toHaveBeenCalledWith(a.id)
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ contents: [{ index: 0, text: png }] }))
  })

  it('ohne Verweis „Bild“ fragt sie die Aufnahme nicht; scheitert die Aufnahme, ist der Start unavailable', async () => {
    const plain = withGlance({ value: png })
    await plain.call(native.start, await plain.open(), plain.a)
    expect(plain.glance).not.toHaveBeenCalled()
    const hidden = withGlance({ reason: 'window-hidden' })
    const draft = await hidden.open()
    expect(await hidden.call(native.start, { ...draft, references: [{ kind: 'glance' }] }, hidden.a)).toEqual({
      reason: 'unavailable'
    })
    expect(hidden.start).not.toHaveBeenCalled()
  })
})
