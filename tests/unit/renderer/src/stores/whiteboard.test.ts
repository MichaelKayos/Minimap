import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBoard, QUICK_STYLE, withStroke } from '@src/shared/whiteboard/board'
import { useWhiteboardStore } from '@src/renderer/src/stores/whiteboard'

const drawn = withStroke(emptyBoard, { tool: 'pen', points: [0, 0, 9, 9], color: '#fff', ...QUICK_STYLE })

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => document.body.replaceChildren())

describe('Store der Whiteboards', () => {
  it('beginnt mit dem Laserpointer und sperrt die App nur mit Stift und Pfeil', () => {
    const store = useWhiteboardStore()
    expect([store.shown, store.blocking]).toEqual([false, false])
    store.toggle()
    expect([store.tool, store.blocking]).toEqual(['laser', false])
    store.tool = 'arrow'
    expect([store.shown, store.blocking]).toEqual([true, true])
    store.toggle()
    expect([store.shown, store.blocking]).toEqual([false, false])
    store.toggle()
    expect(store.tool).toBe('laser')
  })

  it('jede Seite hat ihre Zeichnung, auch nach Aus- und Einschalten', () => {
    const store = useWhiteboardStore()
    store.toggle()
    store.draw('a', drawn)
    store.close()
    store.toggle()
    expect(store.boardOf('a')).toBe(drawn)
    expect(store.boardOf('b')).toBeUndefined()
  })

  it('bekommt die Session einer Seite eine neue ID, zieht ihre Zeichnung mit', () => {
    const store = useWhiteboardStore()
    const page = { view: { kind: 'grid' as const } }
    store.visit('alt', page, () => 'alt')
    store.draw('alt', drawn)
    store.visit('neu', page, () => 'neu')
    expect([store.boardOf('neu'), store.boardOf('alt')]).toEqual([drawn, undefined])
  })

  it('wer auf eine Antwort wartet, findet die Zeichnung auch unter dem neuen Schlüssel', () => {
    const store = useWhiteboardStore()
    const page = { view: { kind: 'grid' as const } }
    store.draw('alt', drawn)
    const waiting = store.drawingAt('alt')
    store.visit('alt', page, () => 'alt')
    store.visit('neu', page, () => 'neu')
    store.today(waiting).problem = 'failed'
    expect(store.drawingOf('neu')).toMatchObject({ board: drawn, problem: 'failed' })
    expect(store.drawingOf('alt')).toBeUndefined()
    // Auch wenn die neue Seite schon besucht war.
    const other = store.drawingAt('b')
    store.draw('a', drawn)
    const moving = store.drawingAt('a')
    store.move('a', 'b')
    expect(store.today(moving)).toBe(other)
    expect(other.board).toBe(drawn)
  })

  it('gibt den Fokus dorthin zurück, wo er beim Einschalten stand; Verschwundenes lässt es', () => {
    const store = useWhiteboardStore()
    const before = document.body.appendChild(document.createElement('button'))
    const other = document.body.appendChild(document.createElement('button'))
    before.focus()
    store.toggle()
    other.focus()
    store.returnFocus()
    expect(document.activeElement).toBe(before)
    other.focus()
    before.remove()
    store.returnFocus()
    expect(document.activeElement).toBe(other)
  })
})
