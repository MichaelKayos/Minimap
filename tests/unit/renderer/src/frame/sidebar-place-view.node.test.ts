import { describe, expect, it } from 'vitest'
import { activeRowKey, placeListView, spokenRow, type PlaceListFrame } from '@src/renderer/src/frame/sidebar-place-view'
import type { SideListRow } from '@src/renderer/src/frame/sidebar-lists'

const frame: PlaceListFrame = { id: 'v-1', label: 'Felder', focusedKey: undefined, currentToken: undefined }
const row = (key: string, more: Partial<SideListRow> = {}): SideListRow => ({ key, title: `Titel ${key}`, ...more })

describe('spokenRow', () => {
  it('nennt Titel und das gesprochene Wort statt der bloßen Zahl', () => {
    expect(spokenRow(row('a', { meta: '4', spokenMeta: '4 Tickets' }))).toBe('Titel a, 4 Tickets')
    expect(spokenRow(row('a', { meta: 'läuft' }))).toBe('Titel a, läuft')
    expect(spokenRow(row('a'))).toBe('Titel a')
  })
})

describe('activeRowKey', () => {
  const rows = [row('a'), row('b', { current: true }), row('c')]
  it('nimmt den zuletzt fokussierten Eintrag, sonst den offenen, sonst den ersten', () => {
    expect(activeRowKey(rows, 'c')).toBe('c')
    expect(activeRowKey(rows, undefined)).toBe('b')
    expect(activeRowKey(rows, 'weg')).toBe('b')
    expect(activeRowKey([row('a'), row('b')], undefined)).toBe('a')
    expect(activeRowKey([], undefined)).toBeUndefined()
  })
})

describe('placeListView', () => {
  it('ist leer ohne eine Zeile, auch mit leeren Abschnitten', () => {
    expect(placeListView({}, frame)).toEqual([])
    expect(placeListView({ groups: [{ key: 'g', heading: 'Leer', rows: [] }] }, frame)).toEqual([])
  })

  it('macht aus Zeilen ohne Abschnitt einen Abschnitt ohne Überschrift, benannt nach der Liste', () => {
    const [group] = placeListView({ rows: [row('a'), row('b')] }, frame)
    expect(group?.key).toBe('all')
    expect(group?.heading).toBeUndefined()
    expect(group?.list).toEqual({ 'aria-label': 'Felder', 'aria-labelledby': undefined })
    expect(group?.rows.map((entry) => entry.attrs.tabindex)).toEqual([0, -1])
  })

  it('benennt einen Abschnitt mit Überschrift nach ihr und färbt sie nach ihrem Ton', () => {
    const groups = [
      { key: 'needs', heading: 'Braucht dich', tone: 'needs-you' as const, rows: [row('a')] },
      { key: 'rest', heading: 'Übrige', rows: [row('b')] }
    ]
    const [needs, rest] = placeListView({ groups }, frame)
    expect(needs?.heading).toEqual({ text: 'Braucht dich', id: 'v-1-needs', class: 'status-needs-you' })
    expect(needs?.list).toEqual({ 'aria-label': undefined, 'aria-labelledby': 'v-1-needs' })
    expect(rest?.heading?.class).toBeUndefined()
  })

  it('bindet je Zeile Klasse, Einzug, Tab-Stelle, Namen und aria-current', () => {
    const rows = [
      row('a', { icon: 'terminal', meta: 'läuft', tone: 'running', depth: 1 }),
      row('b', { current: true, meta: '3', spokenMeta: '3 Läufe' })
    ]
    const [first, second] = placeListView({ rows }, frame)[0]!.rows
    expect(first).toEqual({
      key: 'a',
      title: 'Titel a',
      icon: 'terminal',
      meta: 'läuft',
      metaClass: 'status-running',
      attrs: {
        class: { current: false },
        style: { '--depth': 1 },
        tabindex: -1,
        'data-key': 'a',
        'aria-label': 'Titel a, läuft',
        'aria-current': undefined
      }
    })
    expect(second?.metaClass).toBeUndefined()
    expect(second?.attrs).toMatchObject({ class: { current: true }, style: undefined, tabindex: 0 })
    expect(second?.attrs['aria-current']).toBe('true')
    const located = placeListView({ rows }, { ...frame, currentToken: 'location', focusedKey: 'a' })[0]!.rows
    expect(located.map((entry) => [entry.attrs.tabindex, entry.attrs['aria-current']])).toEqual([
      [0, undefined],
      [-1, 'location']
    ])
  })
})

describe('Zweige und Knopf am Abschnitt (whiteboards/04)', () => {
  it('gibt einer Zeile mit `expanded` einen Pfeil mit Namen, anderen keinen', () => {
    const rows = [row('a', { expanded: false, toggleLabel: 'A aufklappen' }), row('b')]
    const [branch, leaf] = placeListView({ rows }, frame)[0]!.rows
    expect(branch?.toggle).toEqual({ expanded: false, label: 'A aufklappen' })
    expect(leaf?.toggle).toBeUndefined()
  })

  it('reicht den Knopf eines Abschnitts weiter', () => {
    const [group] = placeListView(
      { groups: [{ key: 'g', heading: 'Gruppen', action: { label: 'Neu' }, rows: [row('a')] }] },
      frame
    )
    expect(group?.action).toEqual({ label: 'Neu' })
  })
})
