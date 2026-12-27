import { describe, expect, it } from 'vitest'
import {
  isDeleteKey,
  isMoveKey,
  jumpsByTyping,
  leftTarget,
  nextSelectable,
  pageSize,
  pageTarget,
  rightTarget,
  scrollTopToShow,
  TypeAhead,
  type KeyPress,
  type NavigableRow,
  type TreeRow
} from '@src/renderer/src/explorer/explorer-navigation'
import { TYPE_AHEAD_MS } from '@src/renderer/src/terminal/typed-word'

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

describe('Welche Taste per Tippen springt (app-rahmen/63)', () => {
  it('ein einzelnes Zeichen, auch ein Umlaut, aber nicht `/` und keine benannte Taste', () => {
    expect(jumpsByTyping('p')).toBe(true)
    expect(jumpsByTyping('ä')).toBe(true)
    expect(jumpsByTyping('/')).toBe(false)
    expect(jumpsByTyping('Enter')).toBe(false)
  })

  it('`?` springt nicht, es öffnet die Übersicht der Tastenkürzel (hotkeys-anzeigen)', () => {
    expect(jumpsByTyping('?')).toBe(false)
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

describe('Löschtaste', () => {
  const press = (fields: Partial<KeyPress>): KeyPress => ({
    key: '',
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    isComposing: false,
    ...fields
  })

  it('löscht unter Windows und Linux mit Entf, unter macOS mit Cmd+Rücktaste', () => {
    expect(isDeleteKey(press({ key: 'Delete' }), false)).toBe(true)
    expect(isDeleteKey(press({ key: 'Backspace' }), false)).toBe(false)
    expect(isDeleteKey(press({ key: 'Backspace', metaKey: true }), true)).toBe(true)
    expect(isDeleteKey(press({ key: 'Delete' }), true)).toBe(false)
    expect(isDeleteKey(press({ key: 'Backspace' }), true)).toBe(false)
  })

  it('löscht mit weiteren Tasten oder beim Tippen im Eingabemodus nichts', () => {
    expect(isDeleteKey(press({ key: 'Delete', ctrlKey: true }), false)).toBe(false)
    expect(isDeleteKey(press({ key: 'Delete', metaKey: true }), false)).toBe(false)
    expect(isDeleteKey(press({ key: 'Delete', shiftKey: true }), false)).toBe(false)
    expect(isDeleteKey(press({ key: 'Delete', altKey: true }), false)).toBe(false)
    expect(isDeleteKey(press({ key: 'Delete', isComposing: true }), false)).toBe(false)
    expect(isDeleteKey(press({ key: 'Backspace', metaKey: true, ctrlKey: true }), true)).toBe(false)
  })

  it('kennt die Tasten, die den Cursor bewegen', () => {
    for (const key of ['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']) expect(isMoveKey(key)).toBe(true)
    for (const key of ['ArrowLeft', 'ArrowRight', 'a', 'Enter']) expect(isMoveKey(key)).toBe(false)
  })
})

describe('Pfeile nach rechts und links', () => {
  const tree: TreeRow[] = [
    { kind: 'folder', path: 'docs', depth: 0, expandable: true, expanded: true },
    { kind: 'file', path: 'docs/a.md', depth: 1, expandable: false, expanded: false },
    { kind: 'folder', path: 'docs/leer', depth: 1, expandable: true, expanded: true },
    { kind: 'note', path: 'docs/leer', depth: 2 },
    { kind: 'folder', path: 'src', depth: 0, expandable: true, expanded: false },
    { kind: 'file', path: 'start.txt', depth: 0, expandable: false, expanded: false }
  ]

  it('rechts klappt einen zugeklappten Ordner auf', () => {
    expect(rightTarget(tree, 4)).toBe('open')
  })

  it('rechts springt in einem offenen Ordner auf das erste Kind', () => {
    expect(rightTarget(tree, 0)).toBe(1)
  })

  it('rechts springt nicht auf einen Hinweis und nicht aus der Ebene', () => {
    expect(rightTarget(tree, 2)).toBeUndefined()
    expect(rightTarget(tree, 1)).toBeUndefined()
    expect(rightTarget(tree, 5)).toBeUndefined()
    expect(rightTarget(tree, 3)).toBeUndefined()
    expect(rightTarget(tree, 99)).toBeUndefined()
  })

  it('links klappt einen offenen Ordner zu', () => {
    expect(leftTarget(tree, 0)).toBe('close')
    expect(leftTarget(tree, 2)).toBe('close')
  })

  it('links springt auf den Elternordner', () => {
    expect(leftTarget(tree, 1)).toBe(0)
  })

  it('links bleibt an der Wurzel und auf Hinweisen stehen', () => {
    expect(leftTarget(tree, 4)).toBeUndefined()
    expect(leftTarget(tree, 5)).toBeUndefined()
    expect(leftTarget(tree, 3)).toBeUndefined()
  })

  it('links meldet -1, wenn der Elternordner nicht im Baum steht', () => {
    expect(leftTarget([{ kind: 'file', path: 'x/y', depth: 1, expandable: false, expanded: false }], 0)).toBe(-1)
  })
})

describe('Scrollen zum Cursor', () => {
  it('lässt eine Zeile im Blick stehen', () => {
    expect(scrollTopToShow(2, 0, 280, 28)).toBe(0)
  })

  it('scrollt nach unten so weit, dass die Zeile ganz unten steht', () => {
    expect(scrollTopToShow(20, 0, 280, 28)).toBe(20 * 28 + 28 - 280)
  })

  it('scrollt nach oben bis an den Anfang der Zeile', () => {
    expect(scrollTopToShow(2, 560, 280, 28)).toBe(56)
  })
})
