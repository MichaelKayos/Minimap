import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { useShellDrop, type ShellDropServices } from '@src/renderer/src/composables/use-shell-drop'
import { createDragMarks } from '@src/renderer/src/frame/drag-data'
import type { ShellEntry } from '@src/renderer/src/stores/shells'

/** Ein Zug mit Dateien aus dem System (`Files`); `files` liefert ihre Pfade über `pathOfFile`. */
function dragEvent(type: string, names: string[] = ['a.txt']) {
  const transfer = { types: ['Files'], files: names.map((name) => ({ name })), dropEffect: 'none', getData: () => '' }
  return { type, dataTransfer: transfer, preventDefault: vi.fn() } as unknown as DragEvent
}

/** Ein Ziel, das seine Zuhörer sammelt, damit der Test Ereignisse auslösen kann. */
function fakeTarget() {
  const listeners = new Map<string, (event: DragEvent) => void>()
  return {
    listeners,
    addEventListener: (type: string, listener: (event: DragEvent) => void) => listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
    fire: (event: DragEvent) => listeners.get(event.type)?.(event)
  }
}

function setup(entry: Partial<ShellEntry> = { state: 'open', shell: 'bash' }) {
  const element = fakeTarget()
  const target = ref<ReturnType<typeof fakeTarget>>()
  const dragging = ref(true)
  const services = {
    entry: () => ({ id: 's1', connected: true, ...entry }) as ShellEntry,
    system: 'linux',
    root: () => '/projekt',
    pathOfFile: (file: { name: string }) => `/home/${file.name}`,
    droppedEntry: createDragMarks().droppedEntry,
    paste: vi.fn(),
    focus: vi.fn(),
    dragging: () => dragging.value
  }
  const drop = useShellDrop(
    () => target.value as unknown as HTMLElement | undefined,
    services as unknown as ShellDropServices
  )
  return { element, target, dragging, services, drop }
}

describe('useShellDrop (terminal/61)', () => {
  it('hängt sich an das Ziel und fügt beim Loslassen die Pfade ein, ohne abzuschicken', async () => {
    const { element, target, services, drop } = setup()
    target.value = element
    await nextTick()
    const over = dragEvent('dragover')
    element.fire(over)
    expect(over.preventDefault).toHaveBeenCalled()
    expect(drop.dragOverShell.value).toBe(true)
    element.fire(dragEvent('drop'))
    expect(drop.dragOverShell.value).toBe(false)
    expect(services.paste).toHaveBeenCalledWith(expect.stringContaining('/home/a.txt'))
    expect(services.focus).toHaveBeenCalled()
  })

  it('eine beendete Shell oder eine ohne Namen nimmt nichts an', async () => {
    for (const entry of [{ state: 'ended' as const, shell: 'bash' }, { state: 'open' as const }]) {
      const { element, target, services, drop } = setup(entry)
      target.value = element
      await nextTick()
      const over = dragEvent('dragover')
      element.fire(over)
      element.fire(dragEvent('drop'))
      expect(over.preventDefault).not.toHaveBeenCalled()
      expect(drop.dragOverShell.value).toBe(false)
      expect(services.paste).not.toHaveBeenCalled()
    }
  })

  it('ein Zug, der woanders endet, und ein neues Ziel nehmen die Hervorhebung mit', async () => {
    const { element, target, dragging, drop } = setup()
    target.value = element
    await nextTick()
    element.fire(dragEvent('dragover'))
    dragging.value = false
    await nextTick()
    expect(drop.dragOverShell.value).toBe(false)
    element.fire(dragEvent('dragover'))
    target.value = undefined
    await nextTick()
    expect(drop.dragOverShell.value).toBe(false)
    expect(element.listeners.size).toBe(0)
  })
})
