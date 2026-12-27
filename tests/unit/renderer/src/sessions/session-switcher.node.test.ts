import { describe, expect, it } from 'vitest'
import { session } from '../../../builders'
import type { Build } from '@src/renderer/src/sessions/start-steps'
import {
  availableSessions,
  badgeFor,
  capitalized,
  groupByStatus,
  openMarker,
  othersOf,
  rowAfterKey,
  shortcutLabel,
  startsFresh
} from '@src/renderer/src/sessions/session-switcher'
import { sid } from '@tests/fakes/session-id'

const build = (fields: Partial<Build> = {}): Build =>
  ({
    steps: [{ key: 'drawing', state: 'done' }],
    startedAt: 0,
    fresh: true,
    waking: false,
    ...fields
  }) as Build

describe('Was der Umschalter anbietet', () => {
  it('lässt Archiviertes, Unbekanntes und Session ohne Ort weg', () => {
    const list = [
      session({ id: 'a', location: 'app' }),
      session({ id: 'b', location: 'app', archived: true }),
      session({ id: 'c', location: 'nowhere' }),
      session({ id: 'd' }),
      session({ id: 'e', location: 'terminal' })
    ]
    expect(availableSessions(list).map(({ id }) => id)).toEqual(['a', 'e'])
  })
})

describe('Gruppen nach Status', () => {
  it('ordnet wie das Raster: braucht dich, frei, läuft, unbekannt, beendet', () => {
    const list = [
      session({ id: 'u' }),
      session({ id: 'e', status: 'ended' }),
      session({ id: 'r', status: 'running' }),
      session({ id: 'f', status: 'free' }),
      session({ id: 'n', status: 'needs-you' })
    ]
    expect(groupByStatus(list).map(({ status }) => status)).toEqual([
      'needs-you',
      'free',
      'running',
      undefined,
      'ended'
    ])
  })

  it('lässt leere Gruppen weg und behält die Reihenfolge innerhalb', () => {
    const groups = groupByStatus([session({ id: 'b', status: 'free' }), session({ id: 'a', status: 'free' })])
    expect(groups).toHaveLength(1)
    expect(groups[0]!.sessions.map(({ id }) => id)).toEqual(['b', 'a'])
  })

  it('ist ohne Sessions leer', () => {
    expect(groupByStatus([])).toEqual([])
  })

  it('reiht die anderen Sessions ohne die aktive hintereinander', () => {
    const groups = groupByStatus([session({ id: 'a', status: 'free' }), session({ id: 'b', status: 'needs-you' })])
    expect(othersOf(groups, 'b').map(({ id }) => id)).toEqual(['a'])
    expect(othersOf(groups, undefined).map(({ id }) => id)).toEqual(['b', 'a'])
  })
})

describe('Neue Session, die noch startet', () => {
  it('gilt als frisch, solange der Start nicht fertig ist', () => {
    const running = build({ steps: [{ key: 'drawing', state: 'running' }] } as Partial<Build>)
    expect(startsFresh(session({ status: 'free' }), running, false)).toBe(true)
  })

  it('gilt als frisch, solange sie noch keinen Status hat', () => {
    expect(startsFresh(session(), build(), false)).toBe(true)
  })

  it('ist nach fertigem Start mit Status nicht mehr frisch', () => {
    expect(startsFresh(session({ status: 'free' }), build(), false)).toBe(false)
  })

  it('ohne eigenen Start zählt der laufende Start einer neuen Session, solange der Status fehlt', () => {
    expect(startsFresh(session(), undefined, true)).toBe(true)
    expect(startsFresh(session({ status: 'free' }), undefined, true)).toBe(false)
    expect(startsFresh(session(), undefined, false)).toBe(false)
  })

  it('ignoriert einen Start, der keine neue Session ist', () => {
    expect(startsFresh(session(), build({ fresh: false }), false)).toBe(false)
  })
})

describe('Zahl am Knopf', () => {
  const needsYou = (count: number): string => `${count} brauchen dich`
  const state = (statuses: (string | undefined)[], waiting: number, available: number) => ({
    shortcuts: statuses.map((status) => ({ status })) as { status: 'needs-you' | undefined }[],
    waiting,
    available
  })

  it('zeigt die Anzahl, wenn niemand wartet', () => {
    expect(badgeFor(2, state(['free'], 0, 4), needsYou)).toEqual({ attention: false, text: '4' })
  })

  it('nennt die Wartenden, wenn kein Chip sie zeigt', () => {
    expect(badgeFor(0, state(['needs-you'], 1, 4), needsYou)).toEqual({ attention: true, text: '1 brauchen dich' })
  })

  it('zählt Wartende, die ein Chip schon zeigt, nicht noch einmal', () => {
    expect(badgeFor(1, state(['needs-you'], 1, 4), needsYou)).toEqual({ attention: false, text: '4' })
  })

  it('setzt ein Plus davor, wenn Chips schon Wartende zeigen und weitere bleiben', () => {
    expect(badgeFor(2, state(['needs-you', 'needs-you'], 3, 5), needsYou)).toEqual({
      attention: true,
      text: '+1 brauchen dich'
    })
  })

  it('zählt nur die Chips, die bei dieser Breite stehen', () => {
    const wide = state(['free', 'needs-you'], 1, 3)
    expect(badgeFor(2, wide, needsYou).attention).toBe(false)
    expect(badgeFor(1, wide, needsYou)).toEqual({ attention: true, text: '1 brauchen dich' })
  })
})

describe('Beschriftung und Namen', () => {
  it('setzt Name, Status und Nebenan geöffnet zusammen', () => {
    expect(shortcutLabel('Alpha', 'läuft', true, 'Nebenan geöffnet')).toBe('Alpha · läuft · Nebenan geöffnet')
    expect(shortcutLabel('Alpha', 'läuft', false, 'Nebenan geöffnet')).toBe('Alpha · läuft')
  })

  it('lässt einen leeren Status weg', () => {
    expect(shortcutLabel('Alpha', '', false, 'x')).toBe('Alpha')
  })

  it('schreibt den ersten Buchstaben groß', () => {
    expect(capitalized('braucht dich')).toBe('Braucht dich')
    expect(capitalized('')).toBe('')
  })

  it('markiert die aktive und die nebenan geöffnete Session, sonst nichts', () => {
    expect(openMarker(sid('a'), 'a', 'b')).toBe('current')
    expect(openMarker(sid('b'), 'a', 'b')).toBe('beside')
    expect(openMarker(sid('c'), 'a', 'b')).toBeUndefined()
    expect(openMarker(sid('a'), 'a', 'a')).toBe('current')
  })
})

describe('Pfeiltasten in der Liste', () => {
  it('springt mit Home und End an die Enden', () => {
    expect(rowAfterKey('Home', 2, 5)).toBe(0)
    expect(rowAfterKey('End', 2, 5)).toBe(4)
  })

  it('läuft mit unten und oben im Kreis', () => {
    expect(rowAfterKey('ArrowDown', 1, 3)).toBe(2)
    expect(rowAfterKey('ArrowDown', 2, 3)).toBe(0)
    expect(rowAfterKey('ArrowUp', 1, 3)).toBe(0)
    expect(rowAfterKey('ArrowUp', 0, 3)).toBe(2)
  })

  it('beginnt ohne Fokus oben bei unten und unten bei oben', () => {
    expect(rowAfterKey('ArrowDown', -1, 3)).toBe(0)
    expect(rowAfterKey('ArrowUp', -1, 3)).toBe(2)
  })

  it('tut nichts bei anderen Tasten oder ohne Zeilen', () => {
    expect(rowAfterKey('Enter', 0, 3)).toBeUndefined()
    expect(rowAfterKey('ArrowDown', 0, 0)).toBeUndefined()
  })
})
