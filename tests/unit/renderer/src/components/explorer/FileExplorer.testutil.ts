import { flushPromises, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { FakeApi } from '@tests/unit/fake-api'
import type { ExplorerEntry } from '@src/shared/explorer'
import { useDeletingStore } from '@src/renderer/src/stores/deleting'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import FileExplorer from '@src/renderer/src/components/explorer/FileExplorer.vue'

// Gemeinsamer Aufbau der Tests von FileExplorer (FileExplorer*.test.ts).

export const file = (name: string, link?: ExplorerEntry['link']): ExplorerEntry => ({
  name,
  kind: 'file',
  ...(link ? { link } : {})
})
export const folder = (name: string): ExplorerEntry => ({ name, kind: 'folder' })

/** Der Baum des Beispielprojekts, flach: Ordner vor Dateien. */
export const ROOT = [
  folder('.git'),
  folder('docs'),
  folder('leer'),
  file('plan.canvas'),
  file('README.md'),
  file('start.txt')
]
export const ROW_PX = 28
const originalHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
export type Wrapper = VueWrapper

/** Der Baum, wie in der Umgebung: Dem Hauptprozess folgt der Store in der Liste von `EnvironmentView` (architecture/100). */
export function mountExplorer(options: Parameters<typeof mountWithApp<typeof FileExplorer>>[1]) {
  const mounted = mountWithApp(FileExplorer, options)
  useExplorerStore(mounted.pinia).follow()
  return mounted
}
const titleOf = (row: DOMWrapper<Element>): string => (row.attributes('title') ?? '').split('\n')[0]!
export const rows = (wrapper: Wrapper) => wrapper.findAll('[role="treeitem"]')
export const paths = (wrapper: Wrapper): string[] => rows(wrapper).map(titleOf)
export const row = (wrapper: Wrapper, path: string): DOMWrapper<Element> => {
  const found = rows(wrapper).find((item) => titleOf(item) === path)
  if (!found) throw new Error(`Keine Zeile ${path} in ${paths(wrapper).join(', ')}`)
  return found
}
export const selected = (wrapper: Wrapper): string[] =>
  rows(wrapper)
    .filter((item) => item.attributes('aria-selected') === 'true')
    .map(titleOf)
export const cursor = (wrapper: Wrapper): string | undefined => {
  const found = rows(wrapper).find((item) => item.classes('cursor'))
  return found && titleOf(found)
}
export const tree = (wrapper: Wrapper) => wrapper.get('[role="tree"]')
export const press = (wrapper: Wrapper, key: string, init: KeyboardEventInit = {}) =>
  tree(wrapper).trigger('keydown', { key, ...init })

/** Höhe und Größenbeobachter für happy-dom vor jedem Fall, danach zurück. */
export function useExplorerDom(): void {
  beforeEach(() => {
    localStorage.clear()
    // happy-dom misst nichts: Der Baum bekommt zehn Zeilen Höhe.
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => ROW_PX * 10 })
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private readonly callback: () => void
        constructor(callback: () => void) {
          this.callback = callback
        }
        observe(): void {
          this.callback()
        }
        disconnect(): void {}
      }
    )
  })
  afterEach(() => {
    if (originalHeight) Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalHeight)
    vi.unstubAllGlobals()
  })
}

/**
 * Baum und Ordner mit Ständen aus `nextRevision`: Die Testdatei hält den Zähler, weil Fälle ihn
 * auch selbst erhöhen; jeder Stand im Test ist neuer als der davor (architecture/82).
 */
export function explorerTree(nextRevision: () => number) {
  async function mountTree(root: ExplorerEntry[] = ROOT, options: { host?: 'win32' | 'darwin' } = {}) {
    const mounted = mountExplorer({
      props: { environmentName: 'Beispielprojekt' },
      ...(options.host ? { api: { host: { id: options.host } } } : {})
    })
    mounted.api.emit('explorer.listing', { revision: nextRevision(), folder: '', entries: root })
    await flushPromises()
    return {
      ...mounted,
      deleting: useDeletingStore(),
      entryMenu: useEntryMenuStore(),
      dialogs: useDialogsStore()
    }
  }

  async function open(wrapper: Wrapper, api: FakeApi, path: string, entries: ExplorerEntry[]): Promise<void> {
    await row(wrapper, path).trigger('click')
    api.emit('explorer.listing', { revision: nextRevision(), folder: path, entries })
    await flushPromises()
  }

  return { mountTree, open }
}
