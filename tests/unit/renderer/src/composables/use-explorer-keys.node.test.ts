import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, shallowRef } from 'vue'
import { useExplorerKeys } from '@src/renderer/src/composables/use-explorer-keys'
import { useExplorerSelection } from '@src/renderer/src/composables/use-explorer-selection'
import { useExplorerViewport } from '@src/renderer/src/composables/use-explorer-viewport'
import { ROW_HEIGHT } from '@src/renderer/src/explorer/explorer-view'
import type { ExplorerRow } from '@src/renderer/src/stores/explorer'

const entry = (path: string, kind: 'file' | 'folder' = 'file'): ExplorerRow =>
  ({ kind, path, name: path, depth: 0, expandable: kind === 'folder', expanded: false }) as ExplorerRow

const key = (name: string, fields: Partial<KeyboardEvent> = {}) =>
  ({
    key: name,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    repeat: false,
    isComposing: false,
    preventDefault: vi.fn(),
    ...fields
  }) as unknown as KeyboardEvent

function setup(paths = ['a.md', 'b.md', 'c.md', 'd.md']) {
  const rows = shallowRef<ExplorerRow[]>(paths.map((path) => entry(path)))
  const deleting = shallowRef<{ deleted?: string[] }>()
  const scroller = { scrollTop: 0, clientHeight: 10 * ROW_HEIGHT }
  const entryPaths = computed(() => rows.value.flatMap((row) => (row.kind === 'note' ? [] : [row.path])))
  const choice = useExplorerSelection(entryPaths)
  const viewport = useExplorerViewport({
    rows: () => rows.value,
    scroller: () => scroller,
    active: () => undefined,
    reveal: () => undefined,
    complete: () => true,
    endReveal: vi.fn()
  })
  const services = {
    rows: () => rows.value,
    entryPaths: () => entryPaths.value,
    isMac: false,
    open: vi.fn(),
    mention: (row: { path: string }) => `@${row.path}`,
    inField: () => false,
    remove: vi.fn(),
    showEntryMenu: vi.fn(),
    endReveal: vi.fn(),
    deleting: () => deleting.value,
    refocus: vi.fn()
  }
  const keys = useExplorerKeys(viewport, choice, services as unknown as Parameters<typeof useExplorerKeys>[2])
  viewport.cursorPath.value = paths[0]
  return { keys, viewport, choice, services, rows, deleting }
}

describe('useExplorerKeys (Tastatur im Datei-Baum)', () => {
  it('Pfeil nach unten bewegt den Cursor, Umschalt wählt dazu', () => {
    const { keys, viewport, choice, services } = setup()
    const down = key('ArrowDown')
    keys.navigate(down)
    expect(viewport.cursorPath.value).toBe('b.md')
    expect(down.preventDefault).toHaveBeenCalled()
    expect(services.endReveal).toHaveBeenCalled()
    keys.navigate(key('ArrowDown', { shiftKey: true }))
    expect(choice.selection.value).toEqual(['b.md', 'c.md'])
  })

  it('Enter öffnet, Esc leert die Auswahl, Tippen springt zum passenden Eintrag', () => {
    const { keys, viewport, choice, services } = setup()
    keys.navigate(key('Enter'))
    expect(services.open).toHaveBeenCalledWith(expect.objectContaining({ path: 'a.md' }))
    choice.selection.value = ['a.md']
    keys.navigate(key('Escape'))
    expect(choice.selection.value).toEqual([])
    keys.navigate(key('c'))
    expect(viewport.cursorPath.value).toBe('c.md')
  })

  it('mit Strg, Alt oder Cmd gehört die Taste jemand anderem', () => {
    const { keys, viewport } = setup()
    const down = key('ArrowDown', { ctrlKey: true })
    keys.navigate(down)
    expect(viewport.cursorPath.value).toBe('a.md')
    expect(down.preventDefault).not.toHaveBeenCalled()
  })

  it('Entf löscht die Auswahl in Baumreihenfolge, ohne Auswahl den Eintrag unter dem Cursor', () => {
    const { keys, choice, services } = setup()
    keys.navigate(key('Delete'))
    expect(services.remove).toHaveBeenLastCalledWith(['a.md'])
    choice.selection.value = ['c.md', 'b.md']
    keys.navigate(key('Delete'))
    expect(services.remove).toHaveBeenLastCalledWith(['b.md', 'c.md'])
    keys.navigate(key('Delete', { repeat: true }))
    expect(services.remove).toHaveBeenCalledTimes(2)
  })

  it('nach dem Löschen ist die Auswahl leer und der Cursor auf dem nächsten Eintrag, der bleibt', async () => {
    const { viewport, choice, services, deleting } = setup()
    choice.selection.value = ['b.md']
    deleting.value = {}
    await nextTick()
    deleting.value = { deleted: ['b.md'] }
    await nextTick()
    expect(choice.selection.value).toEqual([])
    expect(viewport.cursorPath.value).toBe('c.md')
    expect(services.refocus).toHaveBeenCalled()
  })

  it('das Menü gilt für die ganze Auswahl, wenn der Eintrag dazugehört', () => {
    const { keys, choice, services } = setup()
    choice.selection.value = ['a.md', 'c.md']
    keys.navigate(key('ContextMenu'))
    expect(services.showEntryMenu).toHaveBeenCalledWith('a.md', '@a.md', true, {
      targets: ['a.md', 'c.md'],
      sessionFiles: expect.any(Array),
      inPane: false
    })
  })
})
