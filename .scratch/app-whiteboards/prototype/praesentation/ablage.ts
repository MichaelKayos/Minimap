/**
 * Die Whiteboards des Fensters: je Seite eines und die gespeicherten Dateien des Ordners. Im Entwurf im Speicher; beim
 * Bau liest und schreibt sie der Hauptprozess. Der Speicherort zieht nach `ENVIRONMENT.md` (Feld `whiteboards`).
 */
import { computed, ref, shallowRef } from 'vue'
import { api } from '@src/renderer/src/app/api'
import { QUICK_STYLE } from '@src/shared/whiteboard/board'
import { emptyBoard, type Board } from './board'
import type { Page, SavedBoard } from './seite'

export const DEFAULT_LOCATION = 'Whiteboards'

/** Ein Ordner im geöffneten Ordner: relativ, nie nach oben. */
export const validLocation = (value: string): boolean =>
  value !== '' && !/^([a-zA-Z]:|[\\/])/.test(value) && !value.split(/[\\/]/).includes('..')

const fileName = (title: string): string => title.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Whiteboard'

export function createStorage() {
  const location = ref(DEFAULT_LOCATION)
  const files = shallowRef<readonly SavedBoard[]>([])
  /** Was in diesem Fenster auf den Seiten steht, gespeichert oder nicht. */
  const drawn = shallowRef<ReadonlyMap<string, Board>>(new Map())

  const listed = computed(() => files.value.filter(({ path }) => path.startsWith(`${location.value}/`)))
  const fileOf = (key: string): SavedBoard | undefined => listed.value.find(({ page }) => page?.key === key)
  /** Die Zeichnung einer Seite: der Stand dieses Fensters, sonst die gespeicherte Datei. */
  const boardOf = (key: string): Board => drawn.value.get(key) ?? fileOf(key)?.board ?? NONE

  function draw(key: string, board: Board): void {
    drawn.value = new Map(drawn.value).set(key, board)
  }

  async function write(name: string, board: Board, page?: Page): Promise<SavedBoard | undefined> {
    const path = `${location.value}/${name}.canvas`
    const styled = { ...board, strokes: board.strokes.map((stroke) => ({ ...stroke, ...QUICK_STYLE })) }
    const result = await api.whiteboards.save({ board: styled, target: { kind: 'new', name } })
    if ('reason' in result) return undefined
    const saved = { path, name, board, page }
    files.value = [saved, ...files.value.filter((file) => file.path !== path)]
    return saved
  }

  /** Eine Seite hat eine Datei, benannt nach ihr; heißt schon eine andere so, zählt der Name weiter. */
  function writePage(page: Page, board: Board): Promise<SavedBoard | undefined> {
    const own = fileOf(page.key)?.name
    if (own) return write(own, board, page)
    const base = fileName(page.title)
    const taken = new Set(listed.value.map(({ name }) => name.toLowerCase()))
    let name = base
    for (let count = 2; taken.has(name.toLowerCase()); count++) name = `${base} ${count}`
    return write(name, board, page)
  }

  function reset(next: readonly SavedBoard[], pages: ReadonlyMap<string, Board> = new Map()): void {
    files.value = next
    drawn.value = pages
  }

  return { location, listed, fileOf, boardOf, draw, write, writePage, reset }
}

const NONE = emptyBoard()
