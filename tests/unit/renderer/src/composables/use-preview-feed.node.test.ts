import { describe, expect, it, vi } from 'vitest'
import { usePreviewFeed, type PreviewFeedServices } from '@src/renderer/src/composables/use-preview-feed'
import type { FilePreview } from '@src/shared/explorer'
import type { PaneId } from '@src/shared/pane'

const pane = 'main' as PaneId
const text = (value: string, hash = value): FilePreview => ({ kind: 'text', text: value, truncated: false, hash })

function setup(options: { markdown?: boolean; canSave?: boolean } = {}) {
  let listener: ((update: { slot: string; path: string; preview: FilePreview }) => void) | undefined
  let save: (() => void) | undefined
  const services = {
    edits: {
      savePreview: vi.fn(async () => ({ ok: true, hash: 'neu' })),
      askOverwrite: vi.fn(async () => false),
      autoSave: false,
      take: vi.fn(() => undefined),
      register: vi.fn(),
      unregister: vi.fn()
    },
    slots: { claim: vi.fn(), release: vi.fn(() => true) },
    preview: {
      show: vi.fn(),
      onUpdate: vi.fn((next: typeof listener) => {
        listener = next
        return () => (listener = undefined)
      })
    },
    followSave: vi.fn((next: () => void) => {
      save = next
      return () => (save = undefined)
    }),
    clearFailure: vi.fn()
  }
  const feed = usePreviewFeed(
    {
      path: 'Plan.md',
      pane,
      name: 'Plan',
      isMarkdown: options.markdown ?? true,
      area: () => undefined,
      focused: () => undefined,
      canSave: () => options.canSave ?? true
    },
    services as unknown as PreviewFeedServices
  )
  const send = (update: { slot: string; path: string; preview: FilePreview }) => listener?.(update)
  return { feed, services, send, save: () => save?.(), listening: () => !!listener }
}

describe('usePreviewFeed (die Datei einer Vorschau und ihr Stand)', () => {
  it('meldet sich an, bittet um die Datei und übernimmt nur Stände dieses Feldes', () => {
    const { feed, services, send } = setup()
    feed.start()
    expect(services.edits.register).toHaveBeenCalledWith(pane, feed.session.guard)
    expect(services.slots.claim).toHaveBeenCalledWith(pane, feed.session.guard)
    expect(services.preview.show).toHaveBeenCalledWith({ slot: pane, path: 'Plan.md' })
    send({ slot: 'other', path: 'Plan.md', preview: text('fremd') })
    expect(feed.preview.value).toBeUndefined()
    send({ slot: pane, path: 'Plan.md', preview: text('# Plan') })
    expect(feed.preview.value).toMatchObject({ text: '# Plan' })
    expect(services.clearFailure).toHaveBeenCalled()
  })

  it('die erste Fassung einer Markdown-Datei bleibt für den Vergleich', () => {
    const { feed, send } = setup()
    feed.start()
    send({ slot: pane, path: 'Plan.md', preview: text('eins', 'h1') })
    send({ slot: pane, path: 'Plan.md', preview: text('zwei', 'h2') })
    expect(feed.firstVersion.value).toEqual({ path: 'Plan.md', revision: 'h1', text: 'eins' })
    const code = setup({ markdown: false })
    code.feed.start()
    code.send({ slot: pane, path: 'Plan.md', preview: text('eins') })
    expect(code.feed.firstVersion.value).toBeUndefined()
  })

  it('Cmd+S speichert nur, wenn das Feld es darf', async () => {
    const allowed = setup()
    allowed.feed.start()
    allowed.send({ slot: pane, path: 'Plan.md', preview: text('eins') })
    allowed.feed.session.input('zwei')
    allowed.save()
    await vi.waitFor(() => expect(allowed.services.edits.savePreview).toHaveBeenCalled())
    const refused = setup({ canSave: false })
    refused.feed.start()
    refused.send({ slot: pane, path: 'Plan.md', preview: text('eins') })
    refused.feed.session.input('zwei')
    refused.save()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(refused.services.edits.savePreview).not.toHaveBeenCalled()
  })

  it('beim Abbau meldet sie alles ab und gibt den Slot frei, außer ein neuer hat ihn schon', () => {
    const { feed, services, listening } = setup()
    feed.start()
    feed.stop()
    expect(listening()).toBe(false)
    expect(services.edits.unregister).toHaveBeenCalledWith(pane, feed.session.guard)
    expect(services.preview.show).toHaveBeenLastCalledWith({ slot: pane })
    const taken = setup()
    taken.services.slots.release.mockReturnValueOnce(false)
    taken.feed.start()
    taken.feed.stop()
    expect(taken.services.preview.show).toHaveBeenCalledTimes(1)
  })

  it('„Neu laden“ bittet den Hauptprozess erneut um die Datei', () => {
    const { feed, services } = setup()
    feed.reload()
    expect(services.preview.show).toHaveBeenCalledWith({ slot: pane, path: 'Plan.md' })
  })
})
