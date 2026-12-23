import { describe, expect, it } from 'vitest'
import { createCaptures } from '@src/main/chat-preview/captures'
import type { AbsolutePath } from '@src/shared/brands'
import { MAX_CAPTURE_BYTES, MAX_ENVIRONMENT_CAPTURE_BYTES, captureInfoSchema } from '@src/shared/browser-capture'
import * as v from 'valibot'
import { fakeCaptureStore } from '@tests/fakes/capture-store'

const root = 'C:/Projekte/kunden' as AbsolutePath
const document = { tabId: 't1', documentEpoch: 3 }
const rect = { x: 10, y: 20, width: 100, height: 50 }

function setup(bytes = 4) {
  const store = fakeCaptureStore()
  let size = bytes
  const host = {
    capture: async () => ({
      png: new Uint8Array(size),
      size: { width: 200, height: 100 },
      viewport: { width: 1440, height: 900 },
      scale: 2
    })
  }
  let tick = 0
  const captures = createCaptures({
    host,
    store,
    now: () => 1_700_000_000_000 + ++tick,
    random: () => new Uint8Array(5)
  })
  return { store, captures, resize: (next: number) => (size = next) }
}

describe('Aufnahmen mit Grenzen (design-studio/14)', () => {
  it('speichert eine Aufnahme mit Kennung, Generation, Viewport, Maßstab und Größe in Gerätepixeln', async () => {
    const { store, captures } = setup()
    const taken = await captures.capture(root, document, rect)
    expect(v.is(captureInfoSchema, taken)).toBe(true)
    expect(taken).toMatchObject({
      documentEpoch: 3,
      viewport: { width: 1440, height: 900 },
      rect,
      size: { width: 200, height: 100 },
      scale: 2,
      bytes: 4
    })
    expect(store.saved(root)).toHaveLength(1)
  })

  it('weist eine Aufnahme über 2 MiB und über 100 MiB je Umgebung ab, ohne Älteres zu löschen', async () => {
    const { store, captures, resize } = setup(MAX_CAPTURE_BYTES + 1)
    expect(await captures.capture(root, document, rect)).toEqual({ reason: 'too-large' })
    resize(MAX_CAPTURE_BYTES)
    const fits = Math.floor(MAX_ENVIRONMENT_CAPTURE_BYTES / (MAX_CAPTURE_BYTES + 400))
    const all = await Promise.all(Array.from({ length: fits + 1 }, () => captures.capture(root, document, rect)))
    expect(all.filter((result) => 'captureId' in result)).toHaveLength(fits)
    expect(all.at(-1)).toEqual({ reason: 'over-budget' })
    expect(store.saved(root)).toHaveLength(fits)
  })

  it('gibt Gründe des Hosts und der Ablage weiter', async () => {
    const { store, captures } = setup()
    store.failing = true
    expect(await captures.capture(root, document, rect)).toEqual({ reason: 'unavailable' })
    const hidden = createCaptures({ host: { capture: async () => ({ reason: 'hidden' as const }) }, store })
    expect(await hidden.capture(root, document, rect)).toEqual({ reason: 'hidden' })
  })
})
