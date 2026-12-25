import { describe, expect, it, vi } from 'vitest'
import { usePreviewFeed, type PreviewFeedServices } from '@src/renderer/src/composables/use-preview-feed'
import type { EditGuard } from '@src/renderer/src/explorer/edit-guard'
import { createParkedDrafts } from '@src/renderer/src/explorer/parked-drafts'
import type { FilePreview } from '@src/shared/explorer'
import type { PaneId } from '@src/shared/pane'

const pane = 'main' as PaneId
const text = (value: string, hash = value): FilePreview => ({ kind: 'text', text: value, truncated: false, hash })

function fakeEdits(fresh = new Set<string>()) {
  const guards = new Map<PaneId, EditGuard>()
  const parked = createParkedDrafts(guards)
  return {
    guards,
    savePreview: vi.fn(async () => ({ ok: true, hash: 'neu' })),
    askOverwrite: vi.fn(async () => false),
    autoSave: false,
    register: vi.fn((at: PaneId, guard: EditGuard) => void guards.set(at, guard)),
    unregister: vi.fn((at: PaneId, guard: EditGuard) => void (guards.get(at) === guard && guards.delete(at))),
    park: vi.fn(parked.park),
    takeParked: vi.fn(parked.take),
    adoptParked: vi.fn(parked.adopt),
    isNewFile: (path: string) => fresh.has(path),
    forgetNewFile: vi.fn((path: string) => fresh.delete(path))
  }
}

function setup(
  options: {
    markdown?: boolean
    canSave?: boolean
    held?: () => boolean
    edits?: ReturnType<typeof fakeEdits>
    fresh?: Set<string>
  } = {}
) {
  let listener: ((update: { slot: string; path: string; preview: FilePreview }) => void) | undefined
  let save: (() => void) | undefined
  const services = {
    edits: options.edits ?? fakeEdits(options.fresh),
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
      canSave: () => options.canSave ?? true,
      held: options.held ?? (() => false)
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

  it('geht nur der Tab nach hinten, bleibt der Entwurf je Pfad; das Feld nimmt ihn beim Zurückkehren still auf', () => {
    let held = true
    const first = setup({ held: () => held })
    first.feed.start()
    first.send({ slot: pane, path: 'Plan.md', preview: text('eins', 'h1') })
    first.feed.session.input('eins!')
    first.feed.stop()
    const { edits } = first.services
    expect(edits.unregister).not.toHaveBeenCalled()
    expect(edits.guards.get(pane)?.isDirty()).toBe(true)
    const back = setup({ held: () => held, edits })
    back.feed.start()
    expect(back.feed.session.model.draft.value).toBe('eins!')
    back.send({ slot: pane, path: 'Plan.md', preview: text('eins', 'h1') })
    expect(back.feed.session.model.draft.value).toBe('eins!')
    expect(back.feed.session.model.dirty.value).toBe(true)
    expect(back.feed.session.model.notice.value).toBeUndefined()
    expect(edits.guards.get(pane)).toBe(back.feed.session.guard)
    held = false
    back.feed.stop()
    expect(edits.guards.has(pane)).toBe(false)
  })

  /** Ein geändertes Feld, dessen Datei ein Tab weiter hält. */
  function editedFirst() {
    const first = setup({ held: () => true })
    first.feed.start()
    first.send({ slot: pane, path: 'Plan.md', preview: text('eins', 'h1') })
    first.feed.session.input('eins!')
    return first
  }

  it('zieht das Feld in einen montierten Tab, baut Vue das neue vor dem Abbau des alten auf: Der Entwurf kommt mit', () => {
    const first = editedFirst()
    const { edits } = first.services
    const moved = setup({ held: () => true, edits })
    first.feed.stop()
    moved.feed.start()
    expect(moved.feed.session.model.draft.value).toBe('eins!')
    expect(edits.guards.get(pane)).toBe(moved.feed.session.guard)
    expect(edits.takeParked('Plan.md')).toBeUndefined()
  })

  it('hängt das alte Feld erst nach dem Einhängen des neuen ab, nimmt das neue den Entwurf auf; kein Eintrag bleibt', () => {
    const first = editedFirst()
    const { edits } = first.services
    const moved = setup({ held: () => true, edits })
    moved.feed.start()
    first.feed.stop()
    expect(moved.feed.session.model.draft.value).toBe('eins!')
    expect(moved.feed.session.model.dirty.value).toBe(true)
    expect(edits.guards.get(pane)).toBe(moved.feed.session.guard)
    expect(edits.takeParked('Plan.md')).toBeUndefined()
  })

  it('ein gehaltener Entwurf, dessen Tab geschlossen wurde, zählt nicht mehr und kommt nicht wieder', () => {
    let held = true
    const first = setup({ held: () => held })
    first.feed.start()
    first.send({ slot: pane, path: 'Plan.md', preview: text('eins', 'h1') })
    first.feed.session.input('eins!')
    first.feed.stop()
    held = false
    const again = setup({ edits: first.services.edits })
    again.feed.start()
    expect(first.services.edits.guards.get(pane)).toBe(again.feed.session.guard)
    expect(again.feed.session.model.dirty.value).toBe(false)
  })

  it('„Neu laden“ bittet den Hauptprozess erneut um die Datei', () => {
    const { feed, services } = setup()
    feed.reload()
    expect(services.preview.show).toHaveBeenCalledWith({ slot: pane, path: 'Plan.md' })
  })

  describe('neue Datei aus „Hinzufügen“ (native-agent-sessions/57)', () => {
    const missing: FilePreview = { kind: 'unavailable', reason: 'missing' }

    it('zeigt einen leeren Editor und schreibt erst beim Speichern, ohne eine Datei zu erwarten', async () => {
      const { feed, services, send, save } = setup({ fresh: new Set(['Plan.md']) })
      feed.start()
      send({ slot: pane, path: 'Plan.md', preview: missing })
      expect(feed.preview.value).toMatchObject({ kind: 'text', text: '' })
      expect(feed.session.model.editing.value).toBe(true)
      expect(feed.session.model.dirty.value).toBe(false)
      // Ein weiterer Stand „fehlt“ beim Tippen ist kein Hinweis.
      feed.session.input('# Neu')
      send({ slot: pane, path: 'Plan.md', preview: missing })
      expect(feed.session.model.notice.value).toBeUndefined()
      expect(services.edits.savePreview).not.toHaveBeenCalled()
      save()
      await vi.waitFor(() =>
        expect(services.edits.savePreview).toHaveBeenCalledWith({
          path: 'Plan.md',
          text: '# Neu',
          expectedHash: null,
          overwrite: false
        })
      )
      feed.stop()
      expect(services.edits.forgetNewFile).toHaveBeenCalledWith('Plan.md')
    })

    it('entsteht die Datei vorher, lädt der Editor sie wie jede Datei', () => {
      const { feed, send } = setup({ fresh: new Set(['Plan.md']) })
      feed.start()
      send({ slot: pane, path: 'Plan.md', preview: missing })
      send({ slot: pane, path: 'Plan.md', preview: text('# Von außen') })
      expect(feed.session.model.draft.value).toBe('# Von außen')
      expect(feed.session.model.base.value).toEqual({ text: '# Von außen', hash: '# Von außen' })
    })

    it('nach dem ersten Speichern ist sie nicht mehr neu: ein späteres Löschen zeigt „fehlt“', async () => {
      const fresh = new Set(['Plan.md'])
      const { feed, services, send, save } = setup({ fresh })
      feed.start()
      send({ slot: pane, path: 'Plan.md', preview: missing })
      feed.session.input('# Neu')
      save()
      await vi.waitFor(() => expect(feed.session.model.base.value).toEqual({ text: '# Neu', hash: 'neu' }))
      send({ slot: pane, path: 'Plan.md', preview: text('# Neu', 'neu') })
      expect(services.edits.forgetNewFile).toHaveBeenCalledWith('Plan.md')
      expect(fresh.has('Plan.md')).toBe(false)
      expect(feed.firstVersion.value).toEqual({ path: 'Plan.md', revision: 'neu', text: '# Neu' })
      send({ slot: pane, path: 'Plan.md', preview: missing })
      expect(feed.preview.value).toEqual(missing)
      expect(feed.session.model.editing.value).toBe(false)
    })

    it('Cmd+S auf der unberührten neuen Datei legt sie leer an', async () => {
      const { feed, services, send, save } = setup({ fresh: new Set(['Plan.md']) })
      feed.start()
      send({ slot: pane, path: 'Plan.md', preview: missing })
      save()
      await vi.waitFor(() =>
        expect(services.edits.savePreview).toHaveBeenCalledWith({
          path: 'Plan.md',
          text: '',
          expectedHash: null,
          overwrite: false
        })
      )
    })

    it('ohne „Hinzufügen“ bleibt eine fehlende Datei fehlend', () => {
      const { feed, send } = setup()
      feed.start()
      send({ slot: pane, path: 'Plan.md', preview: missing })
      expect(feed.preview.value).toEqual(missing)
      expect(feed.session.model.editing.value).toBe(false)
    })
  })
})
