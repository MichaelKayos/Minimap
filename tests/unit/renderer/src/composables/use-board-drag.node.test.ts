import { describe, expect, it, vi } from 'vitest'
import { useBoardDrag } from '@src/renderer/src/composables/use-board-drag'
import { ARCHIVE_COLUMN, type BoardColumn } from '@src/renderer/src/workflow/board-view'
import { columnOf } from '@src/shared/workflow/board'
import { defaultConfig } from '@src/shared/workflow/config'
import { ticket } from '../../../builders'

const config = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Prüfen', closed: 'Zu' },
  'p',
  'f',
  'b'
)
const card = ticket({ path: '.scratch/alpha/issues/02-t.md' })
const from = columnOf(card, config)
const target = config.columns.map(({ id }) => id).find((id) => id !== from)!

function transfer(types: string[] = []) {
  const data: Record<string, string> = {}
  return {
    types,
    setData: (type: string, value: string) => void (data[type] = value),
    effectAllowed: '',
    dropEffect: '',
    data
  }
}

function dragEvent(types?: string[]) {
  return { dataTransfer: transfer(types), preventDefault: vi.fn() } as unknown as DragEvent & {
    preventDefault: ReturnType<typeof vi.fn>
  }
}

function setup(options: { sunset?: boolean; refusal?: 'column' } = {}) {
  const move = vi.fn(() => Promise.resolve())
  const drag = useBoardDrag({
    tickets: () => [card],
    config: () => config,
    feature: () => ({ sunset: options.sunset ?? false }),
    refusalOf: () => options.refusal,
    move
  })
  return { drag, move }
}

const column = (id: string, archive = false) => ({ id, archive }) as BoardColumn
const MARK = 'application/x-minimap-ticket'

describe('useBoardDrag: Karten zwischen Spalten ziehen (infrastructure/27)', () => {
  it('zieht eine Karte in eine andere Spalte und schreibt den Wechsel', () => {
    const { drag, move } = setup()
    const start = dragEvent()
    drag.dragStart(start, card)
    expect(drag.dragged.value).toBe(card.path)
    expect(drag.columnClass(column(from))).toMatchObject({ source: true, droppable: false })
    const over = dragEvent([MARK])
    drag.dragOver(over, target)
    expect(over.preventDefault).toHaveBeenCalled()
    expect(drag.columnClass(column(target))).toMatchObject({ over: true, droppable: true, refused: false })
    drag.drop(dragEvent([MARK]), target)
    expect(move).toHaveBeenCalledWith(card.path, target)
    expect(drag.dragged.value).toBeUndefined()
  })

  it('eine abgewiesene Spalte nennt den Grund und nimmt nichts; das Archiv nimmt nie etwas', () => {
    const { drag, move } = setup({ refusal: 'column' })
    drag.dragStart(dragEvent(), card)
    expect(drag.refused(target)).toBe(true)
    expect(drag.refusalOf(target)).toBe('column')
    expect(drag.droppable(ARCHIVE_COLUMN)).toBe(false)
    drag.drop(dragEvent([MARK]), target)
    expect(move).not.toHaveBeenCalled()
  })

  it('ein eingestelltes Feature lässt nichts ziehen; fremde Marken landen nicht', () => {
    const sunset = setup({ sunset: true })
    sunset.drag.dragStart(dragEvent(), card)
    expect(sunset.drag.dragged.value).toBeUndefined()
    const { drag, move } = setup()
    drag.dragStart(dragEvent(), card)
    drag.dragLeave(target)
    drag.drop(dragEvent(['text/plain']), target)
    expect(move).not.toHaveBeenCalled()
  })
})
