import { flushPromises } from '@vue/test-utils'
import { QUICK_STYLE, type Board } from '@src/shared/whiteboard/board'
import type { Stroke } from '@src/shared/whiteboard/stroke'
import type { ListedWhiteboard, UnreadableWhiteboard } from '@src/shared/whiteboard/saved'
import { mountInFolder } from './WhiteboardSurface.testutil'

interface DiskFile {
  file: ListedWhiteboard
  board: Board
  cards?: number
}

const stroke = (id: string): Stroke => ({ id, tool: 'pen', points: [0, 0, 5, 5], color: '#ffffff', ...QUICK_STYLE })
export const page = (kind: 'grid' | 'archive') => ({
  title: kind,
  view: { kind: 'kept' as const, view: { kind: 'page' as const, page: { kind } } }
})
export const entry = (name: string, more: object = {}) =>
  ({ path: `Whiteboards/${name}.canvas`, name, version: 'v1', ...more }) as ListedWhiteboard

/** Das Whiteboard mit diesen Dateien, ohne `folder` am Speicherort; `unreadable` steht daneben, `more` ersetzt Aufrufe. */
export async function withFiles(files: Record<string, DiskFile>, more: Record<string, unknown> = {}) {
  const disk = new Map(Object.entries(files))
  const unreadable: UnreadableWhiteboard[] = []
  const all = () => [...disk.values()].map(({ file }) => file)
  const board = await mountInFolder({
    list: () => Promise.resolve({ files: all().filter(({ folder }) => folder === undefined), unreadable }),
    listProject: () => Promise.resolve({ files: all(), unreadable }),
    open: ({ path }: { path: string }) =>
      Promise.resolve([...disk.values()].find(({ file }) => file.path === path) ?? { reason: 'missing' }),
    ...more
  })
  const pick = async (name: string) => {
    await board.button('Whiteboard öffnen').trigger('click')
    await flushPromises()
    await board.wrapper
      .findAll('dialog .file')
      .find((one) => one.text().includes(name))!
      .trigger('click')
    await flushPromises()
  }
  const settle = async () => {
    await flushPromises()
    await flushPromises()
  }
  const name = () => board.wrapper.find('.tools .name').text()
  const word = () => board.wrapper.find('.tools .word').text()
  return { ...board, disk, unreadable, pick, settle, name, word }
}

export const board = (...ids: string[]): Board => ({ strokes: ids.map(stroke), notes: [] })
