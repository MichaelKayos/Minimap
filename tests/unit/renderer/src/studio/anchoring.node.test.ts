import { describe, expect, it } from 'vitest'
import { markerBoxes, targetWord } from '@src/renderer/src/studio/target-markers'
import type { NoteEntry } from '@src/shared/studio/note'
import type { TargetMatch } from '@src/shared/studio/reanchor'
import { groupWord, matchesByNote, pageAnchors, reassigned } from '@src/renderer/src/studio/anchoring'

const box = { x: 1, y: 2, width: 3, height: 4 }
const match = (state: TargetMatch['state'], hidden = false, withBox = true): TargetMatch => ({
  state,
  hidden,
  candidates:
    state === 'missing' ? [] : [{ backendNodeId: 1, role: 'button', name: 'A', score: 95, ...(withBox && { box }) }]
})

const note = (id: string, over: Partial<Extract<NoteEntry, { kind: 'editable' }>> = {}): NoteEntry => ({
  kind: 'editable',
  file: `${id}.md`,
  version: 'v',
  id,
  prototype: 'pr-01m9fh5nt0garhjtdh',
  createdAt: '2026-12-11T09:00:00Z',
  revision: 1,
  route: '/kunden',
  viewport: { width: 1280, height: 800 },
  review: 'open',
  targets: [{ role: 'button', name: 'A' }],
  comment: 'x',
  ...over
})

describe('Wörter je Ziel und je Rückmeldung (design-studio/19)', () => {
  it('ein gefundenes, aber nicht gerendertes Ziel heißt „verborgen“ (S13)', () => {
    expect(targetWord(match('attached', true, false))).toBe('hidden')
    expect(targetWord(match('suggested', true, false))).toBe('suggested')
    expect(targetWord(match('unsupported'))).toBe('unsupported')
  })

  it('die Gruppe: gleich, alle gefunden, mehrdeutig, alle fehlen, sonst teilweise zugeordnet', () => {
    expect(groupWord([match('attached'), match('attached')])).toBe('attached')
    expect(groupWord([match('attached'), match('attached', true)])).toBe('attached')
    expect(groupWord([match('attached'), match('ambiguous')])).toBe('ambiguous')
    expect(groupWord([match('missing'), match('unsupported')])).toBe('missing')
    expect(groupWord([match('attached'), match('missing')])).toBe('partial')
    expect(groupWord([match('suggested'), match('suggested')])).toBe('suggested')
    expect(groupWord([])).toBeUndefined()
  })
})

describe('Suche der Seite', () => {
  it('nimmt nur Rückmeldungen mit Zielen am Prototyp und auf der Route der Seite', () => {
    const notes = [
      note('an-1', {
        targets: [
          { role: 'button', name: 'A' },
          { role: 'link', name: 'B' }
        ]
      }),
      note('an-2', { route: '/andere' }),
      note('an-3', { targets: undefined, area: { ...box } }),
      note('an-4', { prototype: 'pr-01m9fh5nt0garhjtdx' }),
      note('an-5')
    ]
    const { anchors, owners } = pageAnchors(notes, { prototypeId: 'pr-01m9fh5nt0garhjtdh', route: '/kunden' })
    expect(owners).toEqual([
      { id: 'an-1', count: 2 },
      { id: 'an-5', count: 1 }
    ])
    expect(anchors.map((anchor) => anchor.name)).toEqual(['A', 'B', 'A'])
    // Doppelte Treffer zählen nur unter den Zielen derselben Rückmeldung (S11).
    expect(anchors.map((anchor) => anchor.group)).toEqual([0, 0, 1])
    const byNote = matchesByNote(owners, [match('attached'), match('missing'), match('suggested')])
    expect(byNote.get('an-1')?.map((item) => item.state)).toEqual(['attached', 'missing'])
    expect(byNote.get('an-5')?.map((item) => item.state)).toEqual(['suggested'])
    expect(matchesByNote(owners, [match('attached')]).size).toBe(0)
  })

  it('Marker nur am ersten automatisch gefundenen, sichtbaren Ziel', () => {
    const byNote = new Map([
      ['an-1', [match('suggested'), match('attached')]],
      ['an-2', [match('attached', true, false)]],
      ['an-3', [match('ambiguous')]]
    ])
    expect([...markerBoxes(byNote)]).toEqual([['an-1', box]])
  })

  it('Neuzuordnung ersetzt nur das gewählte Ziel', () => {
    const targets = [
      { role: 'button', name: 'A' },
      { role: 'link', name: 'B' }
    ]
    expect(reassigned(targets, 1, { role: 'link', name: 'C' })).toEqual([targets[0], { role: 'link', name: 'C' }])
  })
})
