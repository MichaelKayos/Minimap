import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Content } from '../../../../../src/renderer/src/layout'
import { sideOf } from '../../../../../src/renderer/src/split-view'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'
import { openView } from '../../../builders'

const file = (path: string): Content => ({ kind: 'file', path })
const session = (id: string, reading = false): Content => ({ kind: 'session', id, reading })

let view: ReturnType<typeof useViewStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  view.dispatch({ type: 'show', content: file('a.md') })
})

/** Wo das ältere Feld und das daneben liegen und ob das zweite erst das Ziel beim Ziehen ist. */
const placement = (): { base: unknown; beside: unknown; target: boolean } => ({
  base: sideOf(view.drawing, view.base?.id),
  beside: sideOf(view.drawing, view.beside?.id),
  target: !view.beside && view.hovering !== undefined
})
const full = { base: 'full', beside: undefined, target: false }

describe('Datei an den Rand des Vollbilds ziehen', () => {
  it('zeigt ohne Ziehen die eine Ansicht im Vollbild', () => {
    expect(placement()).toEqual(full)
  })

  it('halbiert die Ansicht beim Eintritt in die rechte Zone und rückt sie nach links', () => {
    view.hover('right')
    expect(placement()).toEqual({ base: 'left', beside: 'right', target: true })
  })

  it('halbiert die Ansicht beim Eintritt in die linke Zone und rückt sie nach rechts', () => {
    view.hover('left')
    expect(placement()).toEqual({ base: 'right', beside: 'left', target: true })
  })

  it('stellt das Vollbild wieder her, wenn man die Zone verlässt oder abbricht', () => {
    view.hover('left')
    view.hover(undefined)
    expect(placement()).toEqual(full)
  })

  it('öffnet die Datei beim Loslassen in der freien Hälfte, aktiv und nicht mehr als Ziel', () => {
    view.hover('right')
    view.dispatch({ type: 'split', side: 'right', content: file('docs/b.md') })
    expect(view.view).toEqual(openView(file('a.md'), { side: 'right', content: file('docs/b.md') }))
    expect(view.activePane).toBe(view.beside?.id)
    expect(placement()).toEqual({ base: 'left', beside: 'right', target: false })
    expect(view.hovering).toBeUndefined()
    expect(view.besidePath).toBe('docs/b.md')
    expect(view.baseHasKeys).toBe(false)
  })

  it('ist bereits geteilt, gibt es keine Randzonen: Eintritt und Loslassen ändern nichts', () => {
    view.dispatch({ type: 'split', side: 'right', content: file('b.md') })
    const before = view.view
    view.hover('left')
    view.dispatch({ type: 'split', side: 'left', content: file('c.md') })
    expect(view.view).toBe(before)
    expect(view.hovering).toBeUndefined()
  })
})

describe('Session an den Rand ziehen', () => {
  it('öffnet die Session in der freien Hälfte, mit ihrem Terminal', () => {
    view.dispatch({ type: 'split', side: 'left', content: session('s1') })
    expect(placement()).toEqual({ base: 'right', beside: 'left', target: false })
    expect(view.besideSession).toEqual(session('s1'))
    expect(view.besideTerminalId).toBe('s1')
    view.dispatch({ type: 'replace', pane: view.beside!.id, content: session('s1', true) })
    expect(view.besideTerminalId).toBeUndefined()
    expect(view.contentOf(view.beside?.id)).toEqual(session('s1', true))
    expect(view.contentOf(undefined)).toBeUndefined()
  })

  it('gibt die Tastatur nur dem Terminal der aktiven Hälfte', () => {
    view.dispatch({ type: 'show', content: session('a') })
    expect(view.hasKeys('a')).toBe(true)
    view.dispatch({ type: 'split', side: 'right', content: session('b') })
    expect(view.hasKeys('a')).toBe(false)
    expect(view.hasKeys('b')).toBe(true)
    view.activate(view.base?.id)
    expect(view.hasKeys('a')).toBe(true)
    expect(view.activePane).toBe(view.base?.id)
    view.activate(undefined)
    expect(view.activePane).toBe(view.base?.id)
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
    for (const [to, left] of [[15, 15], [3, 15], [99, 85], [-20, 15]] as const) {
      view.moveDivider(to)
      expect(view.shares).toEqual({ left, right: 100 - left })
    }
  })

  it('beginnt nach ✕ und neuer Teilung wieder bei 50/50', () => {
    view.moveDivider(30)
    view.dispatch({ type: 'close', pane: view.beside!.id })
    view.dispatch({ type: 'split', side: 'left', content: file('c.md') })
    expect(view.shares).toEqual({ left: 50, right: 50 })
  })

  it('behält das Verhältnis, wenn eine Hälfte etwas anderes zeigt', () => {
    view.moveDivider(30)
    view.dispatch({ type: 'replace', pane: view.beside!.id, content: file('c.md') })
    view.dispatch({ type: 'replace', pane: view.beside!.id, content: session('s2') })
    view.activate(view.base?.id)
    view.dispatch({ type: 'show', content: file('d.md'), keepSplit: true })
    expect(view.shares).toEqual({ left: 30, right: 70 })
  })

  it('verschiebt ohne Teilung nichts', () => {
    view.dispatch({ type: 'close', pane: view.base!.id })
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

  it('Zurück und Vor: Dieselbe Teilung behält den Teiler, eine neue beginnt in der Mitte', () => {
    view.dispatch({ type: 'split', side: 'right', content: file('b.md') })
    view.moveDivider(30)
    view.set(openView(file('x.md'), { side: 'right', content: file('y.md') }))
    expect(view.shares).toEqual({ left: 30, right: 70 })
    view.set(openView(file('x.md')))
    view.set(openView(file('x.md'), { side: 'right', content: file('y.md') }))
    expect(view.shares).toEqual({ left: 50, right: 50 })
  })

  it('vergibt nach einer Anordnung von außen nur neue Feld-IDs', () => {
    view.set({ kind: 'open', layout: { root: { kind: 'pane', id: 'p9', content: file('x.md') }, active: 'p9' } })
    view.dispatch({ type: 'split', side: 'right', content: file('y.md') })
    expect(view.beside?.id).toBe('p10')
    expect(view.base?.id).toBe('p9')
  })

  it('Session und Leseansicht des älteren Feldes', () => {
    view.dispatch({ type: 'show', content: session('a') })
    expect([view.activeId, view.readingId, view.previewPath]).toEqual(['a', undefined, undefined])
    view.dispatch({ type: 'show', content: session('a', true) })
    expect([view.activeId, view.readingId]).toEqual([undefined, 'a'])
  })
})
