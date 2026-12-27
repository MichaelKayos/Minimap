import { describe, expect, it } from 'vitest'
import { displayNumbers, type NoteEntry } from '@src/shared/studio/note'
import {
  defaultFilter,
  noteMarkers,
  noteTarget,
  openCount,
  replacedFromOutside,
  visibleNotes
} from '@src/renderer/src/studio/notes'
import type { MarkedElement } from '@src/shared/browser-marking'

const proto = 'pr-01m9fh5nt0garhjtdh'
const other = 'pr-01m9fht620fjwa6c2v'

function note(id: string, fields: Partial<Extract<NoteEntry, { kind: 'editable' }>> = {}): NoteEntry {
  return {
    kind: 'editable',
    file: `${id}.md`,
    version: `v-${id}`,
    id,
    prototype: proto,
    createdAt: '2026-12-11T09:00:00Z',
    revision: 1,
    route: '/kunden',
    viewport: { width: 1440, height: 900 },
    review: 'open',
    comment: `Text ${id}`,
    ...fields
  }
}

const a = note('an-01m9j631vryj1tbam6', { createdAt: '2026-12-11T09:14:03Z' })
const b = note('an-01m9j6fccr5vx1ywcy', { createdAt: '2026-12-11T09:14:03.000Z', review: 'in-review' })
const c = note('an-01m9j724zga7v0yajd', { createdAt: '2026-12-11T08:00:00Z', review: 'resolved', route: '/kunden/neu' })
const d = note('an-01m9j9a1b2c3d4e5f6', { prototype: other, comment: 'Export-Link verschieben' })

describe('Anzeigenummern (Spike 07 §1)', () => {
  it('je Prototyp nach created_at, bei Gleichstand nach ID, zweistellig; mit und ohne Millisekunden gleich', () => {
    const numbers = displayNumbers([a, b, c, d])
    expect(numbers.get(c.id!)).toBe('01')
    expect(numbers.get(a.id!)).toBe('02')
    expect(numbers.get(b.id!)).toBe('03')
    expect(numbers.get(d.id!)).toBe('01')
  })
})

describe('Filter der Spalte', () => {
  const numbers = displayNumbers([a, b, c, d])
  const place = { prototypeId: proto, route: '/kunden' }

  it('Diese Seite zeigt Prototyp und Route, Offen und zur Prüfung, in Nummernfolge', () => {
    expect(visibleNotes([b, c, d, a], defaultFilter(), place, numbers).map(({ id }) => id)).toEqual([a.id, b.id])
  })

  it('Ganzer Prototyp, Erledigt, Alle Prototypen und Suche', () => {
    const filter = defaultFilter()
    expect(visibleNotes([a, b, c, d], { ...filter, scope: 'prototype', status: 'done' }, place, numbers)).toEqual([c])
    expect(visibleNotes([a, b, c, d], { ...filter, scope: 'all', status: 'all' }, place, numbers)).toHaveLength(4)
    expect(visibleNotes([a, b, c, d], { ...filter, scope: 'all', query: 'EXPORT' }, place, numbers)).toEqual([d])
  })

  it('zählt offene Rückmeldungen am Prototyp des Tabs', () => {
    expect(openCount([a, b, c, d], proto)).toBe(2)
  })
})

describe('Marker', () => {
  const numbers = displayNumbers([a, b])
  const page = {
    prototypeId: proto,
    route: '/kunden',
    viewport: { width: 1440, height: 900 },
    scroll: { x: 0, y: 100 }
  }

  it('stehen an der gespeicherten Box minus Rollweg, mit derselben Nummer; zwei an einer Stelle als +1', () => {
    const box = { x: 100, y: 300, width: 80, height: 32 }
    const one = note(a.id!, { createdAt: a.createdAt!, targets: [{ role: 'button', name: '+ Neu', box }] })
    const two = note(b.id!, {
      createdAt: b.createdAt!,
      review: 'in-review',
      targets: [{ role: 'button', name: '+ Neu', box }]
    })
    expect(noteMarkers([one, two], numbers, page)).toEqual(
      [{ id: a.id, no: '02', more: 1, x: 180, y: 200, review: true }].map((marker) => ({
        ...marker,
        no: numbers.get(a.id!)
      }))
    )
  })

  it('ein Bereich nur im gleichen Viewport; erledigte, fremde Routen und andere Breiten ohne Marker', () => {
    const area = note(a.id!, { area: { x: 10, y: 20, width: 50, height: 40, scrollY: 100 } })
    expect(noteMarkers([area], numbers, page)).toMatchObject([{ x: 10, y: 20, area: { x: 10, y: 20 } }])
    expect(noteMarkers([area], numbers, { ...page, viewport: { width: 390, height: 844 } })).toEqual([])
    expect(noteMarkers([{ ...area, review: 'resolved' } as NoteEntry], numbers, page)).toEqual([])
    expect(noteMarkers([area], numbers, { ...page, route: '/x' })).toEqual([])
    // Ohne Rollweg (Debugger nicht bereit) lieber kein Marker als einer an falscher Stelle.
    const { scroll: _scroll, ...unscrolled } = page
    expect(noteMarkers([area], numbers, unscrolled)).toEqual([])
  })

  it('mit wiedergefundenen Zielen: ein Elementziel nur dort, auch in anderem Viewport (design-studio/19)', () => {
    const [one] = [note(a.id!, { review: 'open' })]
    const located = new Map([[a.id!, { x: 300, y: 500, width: 40, height: 20 }]])
    const narrow = { ...page, viewport: { width: 390, height: 844 } }
    expect(noteMarkers([one!], numbers, narrow, located)).toMatchObject([{ id: a.id, x: 340, y: 400 }])
    expect(noteMarkers([one!], numbers, page, new Map())).toEqual([])
  })
})

describe('Von außen ersetzter eigener Stand (Spike 07 §3.1 Punkt 6)', () => {
  const own = { version: 'mine', revision: 3, comment: 'Meins', review: 'open' as const }

  it('nur bei kleinerer Revision; der eigene Stand und gleiche Revision nicht', () => {
    expect(replacedFromOutside(own, note(a.id!, { version: 'fremd', revision: 2 }))).toBe(true)
    expect(replacedFromOutside(own, note(a.id!, { version: 'mine', revision: 3 }))).toBe(false)
    expect(replacedFromOutside(own, note(a.id!, { version: 'fremd', revision: 3 }))).toBe(false)
    expect(replacedFromOutside(undefined, note(a.id!, { revision: 1 }))).toBe(false)
  })
})

describe('Ziel aus der Auswahl', () => {
  it('übernimmt die Felder des Ankers, nie backendNodeId oder Stile', () => {
    const marked: MarkedElement = {
      backendNodeId: 7,
      documentEpoch: 1,
      box: { x: 0, y: 0, width: 1, height: 1 },
      anchor: {
        route: '/kunden',
        viewport: { width: 1440, height: 900 },
        tag: 'button',
        role: 'button',
        name: '+ Neu',
        testId: 'create-customer',
        classes: [],
        ancestors: [{ role: 'banner', name: '' }],
        path: ['header', 'main'],
        box: { x: 10, y: 20, width: 80, height: 32 },
        styles: { display: 'block' },
        keys: ['create-customer']
      }
    }
    const target = noteTarget(marked)
    expect(target).toMatchObject({
      role: 'button',
      name: '+ Neu',
      testId: 'create-customer',
      path: 'main > header > button'
    })
    expect(target.classes).toBeUndefined()
    expect(JSON.stringify(target)).not.toMatch(/backendNodeId|styles|display/)
  })
})
