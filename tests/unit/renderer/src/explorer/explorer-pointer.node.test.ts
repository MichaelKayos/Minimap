import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { EntryRow } from '@src/renderer/src/composables/use-explorer-keys'
import { createDragMarks } from '@src/renderer/src/frame/drag-data'
import { explorerPointer } from '@src/renderer/src/explorer/explorer-pointer'

beforeEach(() => vi.stubGlobal('requestAnimationFrame', () => 0))
afterEach(() => vi.unstubAllGlobals())

const file = (path: string) => ({ kind: 'file', path, expandable: false }) as unknown as EntryRow
const folder = { kind: 'folder', path: 'src', expandable: true } as unknown as EntryRow
const click = (keys: Partial<MouseEvent> = {}) =>
  ({ metaKey: false, ctrlKey: false, shiftKey: false, ...keys }) as MouseEvent

function setup(options: { shown?: boolean; inField?: boolean; mention?: string | undefined } = {}) {
  const selection = ref<string[]>([])
  const anchorPath = ref<string>()
  const cursorPath = ref<string>()
  const services = {
    focusTree: vi.fn(),
    toggle: vi.fn(),
    showFile: vi.fn(async () => options.shown ?? true),
    opened: vi.fn(),
    startFileDrag: createDragMarks().startFileDrag,
    fileDragStarted: vi.fn()
  }
  const pointer = explorerPointer(
    {
      isMac: false,
      selection,
      anchorPath,
      cursorPath,
      active: () => undefined,
      entryPaths: () => ['a.md', 'b.md', 'c.md'],
      inField: () => options.inField ?? false,
      mention: () => ('mention' in options ? options.mention : '@a.md')
    },
    services
  )
  return { pointer, services, selection, anchorPath, cursorPath }
}

describe('explorerPointer: Klicken und Ziehen im Datei-Baum (infrastructure/27)', () => {
  it('ein Klick öffnet die Datei und meldet sie erst, wenn sie gezeigt ist', async () => {
    const { pointer, services, cursorPath } = setup()
    pointer.pointed(click(), file('a.md'))
    expect(cursorPath.value).toBe('a.md')
    await vi.waitFor(() => expect(services.opened).toHaveBeenCalledWith('a.md'))
    const refused = setup({ shown: false })
    refused.pointer.clicked(file('a.md'))
    await Promise.resolve()
    expect(refused.services.opened).not.toHaveBeenCalled()
  })

  it('ein Ordner klappt auf oder zu', () => {
    const { pointer, services } = setup()
    pointer.clicked(folder)
    expect(services.toggle).toHaveBeenCalledWith('src')
    expect(services.showFile).not.toHaveBeenCalled()
  })

  it('Strg-Klick schaltet um, Umschalt-Klick wählt bis zur Zeile', () => {
    const { pointer, services, selection } = setup()
    pointer.pointed(click({ ctrlKey: true }), file('a.md'))
    expect(selection.value).toEqual(['a.md'])
    pointer.pointed(click({ shiftKey: true }), file('c.md'))
    expect(selection.value).toEqual(['a.md', 'b.md', 'c.md'])
    expect(services.showFile).not.toHaveBeenCalled()
  })

  it('zieht eine Datei in die Randzonen, eine aus einem Feld nur als Erwähnung, ohne nichts', () => {
    const data = { setData: vi.fn(), effectAllowed: '' }
    const drag = () => ({ dataTransfer: data, preventDefault: vi.fn() }) as unknown as DragEvent
    const free = setup()
    free.pointer.dragStarted(drag(), file('a.md'))
    expect(free.services.fileDragStarted).toHaveBeenCalledWith('a.md')
    const placed = setup({ inField: true })
    placed.pointer.dragStarted(drag(), file('a.md'))
    expect(placed.services.fileDragStarted).not.toHaveBeenCalled()
    const none = setup({ mention: undefined })
    const event = drag()
    none.pointer.dragStarted(event, file('a.md'))
    expect(event.preventDefault).toHaveBeenCalled()
  })
})
