import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import { useRowDeparture } from '@src/renderer/src/composables/use-row-departure'

const body = { id: 'body' }
beforeEach(() => vi.stubGlobal('document', { body, activeElement: body }))
afterEach(() => vi.unstubAllGlobals())

function element() {
  const attributes = new Map<string, string>()
  return {
    focus: vi.fn(),
    hasAttribute: (name: string) => attributes.has(name),
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    attributes
  }
}

function setup(ids: string[]) {
  const rows = shallowRef(ids.map((id) => ({ id })))
  const dialog = ref(false)
  const elements = new Map(ids.map((id) => [id, element()]))
  const heading = element()
  const scope = effectScope()
  const departure = scope.run(() =>
    useRowDeparture({
      rows: () => rows.value,
      dialogOpen: () => dialog.value,
      row: (id) => (rows.value.some((row) => row.id === id) ? (elements.get(id) as never) : undefined),
      heading: () => heading as never
    })
  )!
  const remove = (id: string) => (rows.value = rows.value.filter((row) => row.id !== id))
  return { departure, rows, dialog, elements, heading, remove, scope }
}

const settle = async () => {
  await nextTick()
  await nextTick()
}

describe('useRowDeparture: Fokus, wenn eine Zeile geht (infrastructure/27)', () => {
  it('geht an die nächste Zeile, an der letzten an die vorherige', async () => {
    const { departure, elements, remove } = setup(['a', 'b', 'c'])
    departure.plan('b')
    remove('b')
    await settle()
    expect(elements.get('c')!.focus).toHaveBeenCalledOnce()
    departure.plan('c')
    remove('c')
    await settle()
    expect(elements.get('a')!.focus).toHaveBeenCalledOnce()
  })

  it('ohne Nachbarn an die Überschrift, die dafür fokussierbar wird', async () => {
    const { departure, heading, remove } = setup(['a'])
    departure.plan('a')
    remove('a')
    await settle()
    expect(heading.attributes.get('tabindex')).toBe('-1')
    expect(heading.focus).toHaveBeenCalledOnce()
  })

  it('wartet, solange ein Dialog offen ist, und lässt einen sinnvollen Fokus stehen', async () => {
    const { departure, dialog, elements, remove } = setup(['a', 'b'])
    dialog.value = true
    departure.plan('a')
    remove('a')
    await settle()
    expect(elements.get('b')!.focus).not.toHaveBeenCalled()
    dialog.value = false
    await settle()
    expect(elements.get('b')!.focus).toHaveBeenCalledOnce()
    const kept = setup(['x', 'y'])
    vi.stubGlobal('document', { body, activeElement: { isConnected: true } })
    kept.departure.plan('x')
    kept.remove('x')
    await settle()
    expect(kept.elements.get('y')!.focus).not.toHaveBeenCalled()
  })

  it('geht die Liste mit der letzten Zeile, folgt der Fokus trotzdem', async () => {
    const { departure, heading, scope } = setup(['a'])
    departure.plan('a')
    scope.stop()
    await settle()
    expect(heading.focus).toHaveBeenCalledOnce()
  })
})
