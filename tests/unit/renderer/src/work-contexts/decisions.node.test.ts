import { expect, it } from 'vitest'
import { entryLabel, nearest } from '@src/renderer/src/work-contexts/decisions'

const entries = [
  { id: 'a', section: 'tasks', text: 'eins' },
  { id: 'b', section: 'notes', text: 'zwei' },
  { id: 'c', section: 'tasks', text: 'drei' }
]
const words = { sections: { tasks: 'Aufgaben' }, entry: (section: string, index: number) => `${section} ${index}` }

it('nennt Abschnitt und Stelle des Eintrags im Abschnitt', () => {
  expect(entryLabel(entries, entries[2], 'tasks', words)).toBe('Aufgaben 2')
})

it('nennt ohne Eintrag nur den Abschnitt, ohne Namen im Katalog seinen Schlüssel', () => {
  expect(entryLabel(entries, undefined, 'tasks', words)).toBe('Aufgaben')
  expect(entryLabel(entries, undefined, 'eigene', words)).toBe('eigene')
})

it('nimmt den Prüfschritt an der Stelle, nach dem letzten den davor', () => {
  expect(nearest(['a', 'b', 'c'], 1)).toBe('b')
  expect(nearest(['a', 'b'], 2)).toBe('b')
  expect(nearest(['a'], -1)).toBe('a')
  expect(nearest([], 0)).toBeUndefined()
})
