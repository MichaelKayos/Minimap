import { describe, expect, it } from 'vitest'
import { compareRevisions, restoreChanges, selects } from '@src/shared/work-contexts/history'

const a = '00000000-0000-4000-8000-00000000000a'
const b = '00000000-0000-4000-8000-00000000000b'
const c = '00000000-0000-4000-8000-00000000000c'

describe('Fassungen vergleichen (Ticket 56)', () => {
  it('nennt je Eintrag neu, entfernt oder geändert, gleiche Einträge nicht', () => {
    const from = {
      title: 'Alt',
      entries: [
        { id: a, section: 'notes', text: 'Ziel' },
        { id: b, section: 'tests', text: 'Unit grün' }
      ]
    }
    const to = {
      title: 'Neu',
      entries: [
        { id: a, section: 'notes', text: 'Ziel' },
        { id: c, section: 'tests', text: 'Lint grün' }
      ]
    }
    expect(compareRevisions(from, to)).toEqual({
      title: { from: 'Alt', to: 'Neu' },
      entries: [
        { id: c, section: 'tests', from: null, to: 'Lint grün', kind: 'added' },
        { id: b, section: 'tests', from: 'Unit grün', to: null, kind: 'removed' }
      ]
    })
    expect(compareRevisions(from, from)).toEqual({ entries: [] })
  })
})

describe('Wiederherstellen als gewöhnliche Änderung (Ticket 56)', () => {
  it('bearbeitet, löscht und holt gelöschte Einträge zurück, je mit der gesehenen Basis', () => {
    const candidates = [
      { id: a, section: 'tests', target: 'Unit grün', base: 'Unit rot' },
      { id: b, section: 'tests', target: 'E2E grün', base: null },
      { id: c, section: 'tests', target: null, base: 'Neu' },
      { id: '00000000-0000-4000-8000-00000000000d', section: 'tests', target: 'Gleich', base: 'Gleich' }
    ]
    expect(restoreChanges(candidates, 4)).toEqual({
      changes: [
        { kind: 'edit', id: a, text: 'Unit grün', base: 4 },
        { kind: 'edit', id: b, text: 'E2E grün', base: 4 },
        { kind: 'remove', id: c, base: 4 }
      ],
      revive: [b]
    })
  })

  it('wählt nach Abschnittsschlüssel und Eintrag; ohne Auswahl alles', () => {
    const entry = { id: a, section: 'tests' }
    expect(selects({}, entry)).toBe(true)
    expect(selects({ sections: ['tests'] }, entry)).toBe(true)
    expect(selects({ sections: ['notes'] }, entry)).toBe(false)
    expect(selects({ sections: [], entries: [a] }, entry)).toBe(true)
  })
})
