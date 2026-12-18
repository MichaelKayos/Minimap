import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref, shallowRef } from 'vue'
import { useCanvasText } from '@src/renderer/src/composables/use-canvas-text'
import type { CanvasDoc } from '@src/shared/canvas/model'

function setup() {
  const doc = shallowRef<CanvasDoc | undefined>({
    nodes: [{ id: 'n1', type: 'text', text: 'alt', x: 0, y: 0, width: 10, height: 10 }],
    edges: []
  } as unknown as CanvasDoc)
  const writable = ref(true)
  const canvas = {
    doc,
    canEdit: computed(() => writable.value),
    hold: vi.fn(),
    apply: vi.fn((change: (d: CanvasDoc) => CanvasDoc, _opts?: { undoGroup?: string }) => {
      doc.value = change(doc.value!)
    })
  }
  const edit = useCanvasText(canvas, () => () => undefined)
  return { edit, canvas, writable, doc }
}

describe('useCanvasText: Textfeld einer Canvas (infrastructure/27)', () => {
  it('liest den Knoten und schreibt ihn mit seiner Gruppe zurück', () => {
    const { edit, canvas } = setup()
    edit.begin('n1')
    expect(edit.draft.value).toBe('alt')
    expect(canvas.hold).toHaveBeenCalledWith('n1')
    edit.draft.value = 'neu'
    edit.end()
    expect(canvas.apply).toHaveBeenCalledWith(expect.any(Function), { undoGroup: expect.stringContaining('n1') })
    expect(canvas.doc.value?.nodes[0]).toMatchObject({ text: 'neu' })
  })

  it('ruht die Datei, kommt der Text ins Dokument, sobald sie sich wieder ändern lässt', async () => {
    const { edit, canvas, writable } = setup()
    edit.begin('n1')
    edit.draft.value = 'vorgemerkt'
    writable.value = false
    await nextTick()
    edit.end()
    expect(canvas.apply).not.toHaveBeenCalled()
    writable.value = true
    await nextTick()
    expect(canvas.doc.value?.nodes[0]).toMatchObject({ text: 'vorgemerkt' })
  })
})
