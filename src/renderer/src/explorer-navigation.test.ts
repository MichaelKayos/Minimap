import { describe, expect, it } from 'vitest'
import { nextSelectable, pageSize, pageTarget, TYPE_AHEAD_MS, TypeAhead, type NavigableRow } from './explorer-navigation'

const entry = (name: string): NavigableRow => ({ kind: 'file', name })
const note: NavigableRow = { kind: 'note' }
/** Der Baum des Beispielprojekts: plan.canvas, README.md, src, … (dateien/23). */
const rows = ['docs', 'plan.canvas', 'README.md', 'src', 'start.txt'].map(entry)

function typing(): { ahead: TypeAhead; wait: (ms: number) => void } {
  let now = 1_000
  return { ahead: new TypeAhead(() => now), wait: (ms) => void (now += ms) }
}

describe('Tippsuche im Baum (dateien/23)', () => {
  it('springt zum ersten Eintrag mit diesem Anfang, ohne auf Groß- und Kleinschreibung zu achten', () => {
    const { ahead } = typing()
    expect(ahead.find(rows, 0, 'p')).toBe(1)
  })

  it('ein neues Wort beginnt nach einer Pause, davor verlängern die Buchstaben das Wort', () => {
    const { ahead, wait } = typing()
    expect(ahead.find(rows, 0, 'p')).toBe(1)
    wait(TYPE_AHEAD_MS + 100)
    expect(ahead.find(rows, 1, 'r')).toBe(2)
    wait(100)
    expect(ahead.find(rows, 2, 'e')).toBe(2)
    wait(TYPE_AHEAD_MS + 100)
    expect(ahead.find(rows, 2, 's')).toBe(3)
    // Ohne Pause: „st“ statt „s“.
    wait(100)
    expect(ahead.find(rows, 3, 't')).toBe(4)
  })

  it('derselbe Buchstabe mehrmals springt weiter zum nächsten Eintrag, am Ende wieder nach vorn', () => {
    const { ahead, wait } = typing()
    expect(ahead.find(rows, 0, 's')).toBe(3)
    wait(100)
    expect(ahead.find(rows, 3, 's')).toBe(4)
    wait(100)
    expect(ahead.find(rows, 4, 's')).toBe(3)
  })

  it('findet nichts, wenn kein Eintrag so beginnt, und ignoriert Hinweiszeilen', () => {
    const { ahead } = typing()
    expect(ahead.find(rows, 0, 'x')).toBeUndefined()
    const withNote: NavigableRow[] = [note, entry('lesen.md')]
    expect(new TypeAhead(() => 5).find(withNote, 1, 'l')).toBe(1)
  })

  it('zeigt „tippt gerade“ nur innerhalb der Frist', () => {
    const { ahead, wait } = typing()
    expect(ahead.typing()).toBe(false)
    ahead.find(rows, 0, 'p')
    expect(ahead.typing()).toBe(true)
    wait(TYPE_AHEAD_MS + 1)
    expect(ahead.typing()).toBe(false)
  })
})

describe('Bild auf und ab im Baum (dateien/23)', () => {
  it('eine Seite ist die sichtbare Höhe weniger eine Zeile, mindestens eine', () => {
    expect(pageSize(280, 28)).toBe(9)
    expect(pageSize(0, 28)).toBe(1)
    expect(pageSize(28, 28)).toBe(1)
  })

  it('springt in einem kurzen Baum an den Rand', () => {
    expect(pageTarget('PageUp', rows, 3, 9)).toBe(0)
    expect(pageTarget('PageDown', rows, 0, 9)).toBe(4)
  })

  it('springt in einem langen Baum genau eine Seite weit', () => {
    const long = Array.from({ length: 50 }, (_, n) => entry(`datei-${n}`))
    expect(pageTarget('PageDown', long, 5, 9)).toBe(14)
    expect(pageTarget('PageUp', long, 20, 9)).toBe(11)
  })

  it('überspringt Hinweiszeilen am Ziel', () => {
    const tree: NavigableRow[] = [entry('a'), note, entry('b'), note]
    expect(pageTarget('PageDown', tree, 0, 9)).toBe(2)
    expect(pageTarget('PageUp', tree, 3, 9)).toBe(0)
    expect(nextSelectable(tree, 1, 1)).toBe(2)
    expect(nextSelectable(tree, 3, 1)).toBeUndefined()
  })
})
