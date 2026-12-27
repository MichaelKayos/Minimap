import { expect, it } from 'vitest'
import { shownPulls } from '@src/renderer/src/phone/pull-list'
import type { RemotePull } from '@src/shared/remote/pulls'

const pull = (id: string, part: Partial<RemotePull> = {}): RemotePull => ({
  id,
  title: id,
  project: 'minimap',
  stage: null,
  draft: true,
  mine: false,
  review: false,
  blocked: false,
  blockers: [],
  ...part
})
const rows = [
  pull('unbekannt', { mine: true }),
  pull('alt', { quietMs: 900, review: true }),
  pull('neu', { quietMs: 10, mine: true, project: 'shop' }),
  pull('mittel', { quietMs: 50, blocked: true })
]
const ids = (...choice: [Parameters<typeof shownPulls>[1], string]) => shownPulls(rows, ...choice).map(({ id }) => id)

it('ordnet nach der letzten Änderung, ohne bekannte ans Ende, und lässt die Eingabe unverändert', () => {
  expect(ids('all', '')).toEqual(['neu', 'mittel', 'alt', 'unbekannt'])
  expect(rows[0]!.id).toBe('unbekannt')
})
it('filtert nach Meine, Review, Blockiert und Projekt', () => {
  expect(ids('mine', '')).toEqual(['neu', 'unbekannt'])
  expect(ids('review', '')).toEqual(['alt'])
  expect(ids('blocked', '')).toEqual(['mittel'])
  expect(ids('mine', 'shop')).toEqual(['neu'])
  expect(ids('blocked', 'shop')).toEqual([])
})
