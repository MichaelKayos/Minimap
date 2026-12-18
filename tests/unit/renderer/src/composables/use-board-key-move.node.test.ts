import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { useBoardKeyMove, type BoardKeyMoveServices } from '@src/renderer/src/composables/use-board-key-move'
import { m } from '@src/renderer/src/composables/use-i18n'
import { moveRefusal } from '@src/shared/workflow/board'
import type { Ticket } from '@src/shared/workflow/model'
import { config, ticket } from '../components/workflow/workflow-fixture'

const altRight = () =>
  ({
    key: 'ArrowRight',
    altKey: true,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    preventDefault: vi.fn()
  }) as unknown as KeyboardEvent

function setup(options: { sunset?: boolean; moved?: boolean } = {}) {
  const columns = ref(0)
  const title = { focus: vi.fn() }
  let active: unknown
  const timers: { run: () => void; ms: number }[] = []
  const services = {
    host: 'win32',
    config: () => config,
    sunset: () => options.sunset ?? false,
    refusalOf: (item: Ticket, column: string) => moveRefusal(item, column, config),
    notify: vi.fn(),
    move: vi.fn(async () => options.moved ?? true),
    title: vi.fn(() => title),
    active: () => active,
    setTimer: vi.fn((run: () => void, ms: number) => {
      timers.push({ run, ms })
      return () => undefined
    })
  }
  const keys = useBoardKeyMove(() => columns.value, services as unknown as BoardKeyMoveServices)
  return { keys, services, title, timers, redraw: () => columns.value++, focusTitle: () => (active = title) }
}

describe('useBoardKeyMove (Alt+←/→ auf dem Titel)', () => {
  it('schiebt in die nächste erlaubte Spalte; der Fokus folgt der neu gebauten Karte', async () => {
    const { keys, services, title, redraw } = setup()
    const event = altRight()
    await keys.keyMove(event, ticket('02'))
    expect(event.preventDefault).toHaveBeenCalled()
    expect(services.move).toHaveBeenCalledWith(ticket('02').path, 'build')
    redraw()
    await nextTick()
    expect(title.focus).toHaveBeenCalled()
    expect(keys.refocus.value).toBeUndefined()
  })

  it('hat der alte Titel den Fokus noch, wartet es auf den neuen Stand', async () => {
    const { keys, title, redraw, focusTitle } = setup()
    await keys.keyMove(altRight(), ticket('02'))
    focusTitle()
    redraw()
    await nextTick()
    expect(title.focus).not.toHaveBeenCalled()
    expect(keys.refocus.value).toBe(ticket('02').path)
  })

  it('kommt der neue Stand nie, gibt es den Fokus nach drei Sekunden auf', async () => {
    const { keys, timers } = setup()
    await keys.keyMove(altRight(), ticket('02'))
    expect(timers.map(({ ms }) => ms)).toEqual([3_000])
    timers[0]?.run()
    expect(keys.refocus.value).toBeUndefined()
  })

  it('scheitert das Schieben, wartet der Fokus auf nichts', async () => {
    const { keys } = setup({ moved: false })
    await keys.keyMove(altRight(), ticket('02'))
    expect(keys.refocus.value).toBeUndefined()
  })

  it('im eingestellten Feature schiebt es nicht, sondern sagt warum', async () => {
    const { keys, services } = setup({ sunset: true })
    await keys.keyMove(altRight(), ticket('02'))
    expect(services.move).not.toHaveBeenCalled()
    expect(services.notify).toHaveBeenCalledWith(
      m().workflow.board.moveRefused('#02', m().workflow.startRefusal.sunset)
    )
  })

  it('andere Tasten lässt es durch', async () => {
    const { keys, services } = setup()
    const event = { ...altRight(), key: 'ArrowUp' } as KeyboardEvent
    await keys.keyMove(event, ticket('02'))
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(services.move).not.toHaveBeenCalled()
  })
})
