import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Content } from '../../../../../src/renderer/src/sessions/split-view'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'

const file = (path: string): Content => ({ kind: 'file', path })
const session = (id: string, reading = false): Content => ({ kind: 'session', id, reading })

let view: ReturnType<typeof useViewStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  view.dispatch({ type: 'show', content: file('a.md') })
})

describe('Datei an den Rand des Vollbilds ziehen', () => {
  it('zeigt ohne Ziehen die eine Ansicht im Vollbild', () => {
    expect(view.layout).toEqual({ primary: 'full', target: false })
  })

  it('halbiert die Ansicht beim Eintritt in die rechte Zone und rückt sie nach links', () => {
    view.hover('right')
    expect(view.layout).toEqual({ primary: 'left', secondary: 'right', target: true })
  })

  it('halbiert die Ansicht beim Eintritt in die linke Zone und rückt sie nach rechts', () => {
    view.hover('left')
    expect(view.layout).toEqual({ primary: 'right', secondary: 'left', target: true })
  })

  it('stellt das Vollbild wieder her, wenn man die Zone verlässt oder abbricht', () => {
    view.hover('left')
    view.hover(undefined)
    expect(view.layout).toEqual({ primary: 'full', target: false })
  })

  it('öffnet die Datei beim Loslassen in der freien Hälfte, aktiv und nicht mehr als Ziel', () => {
    view.hover('right')
    view.dispatch({ type: 'split', side: 'right', content: file('docs/b.md') })
    expect(view.splitView).toEqual({ active: 'secondary', second: { side: 'right', content: file('docs/b.md') } })
    expect(view.layout).toEqual({ primary: 'left', secondary: 'right', target: false })
    expect(view.secondPath).toBe('docs/b.md')
    expect(view.primaryHasKeys).toBe(false)
  })

  it('ist bereits geteilt, gibt es keine Randzonen: Eintritt und Loslassen ändern nichts', () => {
    view.dispatch({ type: 'split', side: 'right', content: file('b.md') })
    const before = view.view
    view.hover('left')
    view.dispatch({ type: 'split', side: 'left', content: file('c.md') })
    expect(view.view).toBe(before)
    expect(view.splitView.hovering).toBeUndefined()
  })
})

describe('Session an den Rand ziehen', () => {
  it('öffnet die Session in der freien Hälfte, mit ihrem Terminal', () => {
    view.dispatch({ type: 'split', side: 'left', content: session('s1') })
    expect(view.layout).toEqual({ primary: 'right', secondary: 'left', target: false })
    expect(view.secondSession).toEqual(session('s1'))
    expect(view.secondTerminalId).toBe('s1')
    view.dispatch({ type: 'second', content: session('s1', true) })
    expect(view.secondTerminalId).toBeUndefined()
  })

  it('gibt die Tastatur nur dem Terminal der aktiven Hälfte', () => {
    view.dispatch({ type: 'show', content: session('a') })
    expect(view.hasKeys('a')).toBe(true)
    view.dispatch({ type: 'split', side: 'right', content: session('b') })
    expect(view.hasKeys('a')).toBe(false)
    expect(view.hasKeys('b')).toBe(true)
    view.activateHalf('primary')
    expect(view.hasKeys('a')).toBe(true)
    expect(view.activeHalf()).toBe('primary')
  })
})

describe('Teiler zwischen den Hälften verschieben', () => {
  beforeEach(() => view.dispatch({ type: 'split', side: 'right', content: file('b.md') }))

  it('beginnt jede Teilung bei 50/50', () => {
    expect(view.shares).toEqual({ left: 50, right: 50 })
  })

  it('verschiebt das Verhältnis stufenlos dorthin, wo der Teiler steht', () => {
    view.moveDivider(30)
    expect(view.shares).toEqual({ left: 30, right: 70 })
    view.moveDivider(72.5)
    expect(view.shares).toEqual({ left: 72.5, right: 27.5 })
  })

  it('lässt keine Hälfte schmaler als 15 % werden, auch wenn die Maus weiter geht', () => {
    for (const [to, left] of [
      [15, 15],
      [3, 15],
      [99, 85],
      [-20, 15]
    ] as const) {
      view.moveDivider(to)
      expect(view.shares).toEqual({ left, right: 100 - left })
    }
  })

  it('beginnt nach ✕ und neuer Teilung wieder bei 50/50', () => {
    view.moveDivider(30)
    view.dispatch({ type: 'close', half: 'secondary' })
    view.dispatch({ type: 'split', side: 'left', content: file('c.md') })
    expect(view.shares).toEqual({ left: 50, right: 50 })
  })

  it('behält das Verhältnis, wenn eine Hälfte etwas anderes zeigt', () => {
    view.moveDivider(30)
    view.dispatch({ type: 'second', content: file('c.md') })
    view.dispatch({ type: 'second', content: session('s2') })
    view.activateHalf('primary')
    view.dispatch({ type: 'show', content: file('d.md'), keepSplit: true })
    expect(view.shares).toEqual({ left: 30, right: 70 })
  })

  it('verschiebt ohne Teilung nichts', () => {
    view.dispatch({ type: 'close', half: 'primary' })
    view.moveDivider(30)
    expect(view.shares).toEqual({ left: 50, right: 50 })
  })
})

describe('was der Hauptbereich zeigt', () => {
  it('Raster, Listen, Features und Board unter dem Vollbild', () => {
    expect(view.previewPath).toBe('a.md')
    view.dispatch({ type: 'board', feature: 'f' })
    expect(view.workflowView).toBe('board')
    view.dispatch({ type: 'leave' })
    expect(view.view).toEqual({ kind: 'board', feature: 'f' })
    view.dispatch({ type: 'list', kind: 'ended' })
    expect(view.list).toBe('ended')
    expect(view.workflowView).toBeUndefined()
    view.dispatch({ type: 'starting' })
    expect(view.newSessionShown).toBe(true)
    expect(view.activeId).toBeUndefined()
  })

  it('Session und Leseansicht der ersten Hälfte', () => {
    view.dispatch({ type: 'show', content: session('a') })
    expect([view.activeId, view.readingId, view.previewPath]).toEqual(['a', undefined, undefined])
    view.dispatch({ type: 'show', content: session('a', true) })
    expect([view.activeId, view.readingId]).toEqual([undefined, 'a'])
  })
})
