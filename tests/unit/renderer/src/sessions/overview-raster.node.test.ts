import { describe, expect, it } from 'vitest'
import { session } from '@tests/unit/builders'
import type { Session } from '@src/shared/session'
import {
  isEmptyFilter,
  isNoticeEmpty,
  isOnlyCard,
  isTileHidden,
  overviewTiles,
  shellsInView,
  showsAttention,
  showsFilterRow
} from '@src/renderer/src/sessions/overview-raster'
import { rasterPlaces } from '@src/renderer/src/sessions/raster-tiles'
import type { Grouping } from '@src/renderer/src/sessions/session-identity'

const sessions = [
  session({ id: 'a', status: 'running' }),
  session({ id: 'b', status: 'needs-you', worktree: '/umgebung/wt' })
]
const wt = { path: '/umgebung/wt' }

function tilesOf(inRaster: Session[], view: { group?: Grouping; worktree?: { path: string | null } | undefined } = {}) {
  return overviewTiles({
    inRaster,
    all: inRaster,
    newSession: undefined,
    builds: new Map(),
    group: view.group ?? 'default',
    worktree: view.worktree
  })
}

/** Die Hinweise mit einem Raster aus zwei Sessions und zwei Terminals, alles sichtbar. */
const facts = (change: Partial<Parameters<typeof isOnlyCard>[0]> = {}) => ({
  worktree: undefined,
  read: true,
  failed: false,
  filtered: false,
  tiles: 2,
  shells: 2,
  visibleTiles: 2,
  visibleShells: 2,
  ...change
})

describe('overviewTiles: Kacheln und ihre Reihenfolge (infrastructure/24)', () => {
  it('leer, bis die Sessions gelesen sind', () => {
    expect(
      overviewTiles({
        inRaster: undefined,
        all: [],
        newSession: undefined,
        builds: new Map(),
        group: 'default',
        worktree: undefined
      })
    ).toEqual([])
  })

  it('in der Ansicht eines Worktrees gilt die Gruppierung nicht: „braucht dich“ bleibt vorn (worktree-management/29)', () => {
    const byKind = [
      session({ id: 'n', status: 'needs-you', kind: 'terminal', worktree: '/umgebung/wt' }),
      session({ id: 'r', status: 'running', kind: 'native', worktree: '/umgebung/wt' })
    ]
    const order = (worktree?: typeof wt) =>
      tilesOf(byKind, { group: 'kind', worktree }).map((tile) => tile.session.status)
    expect(order()).toEqual(['running', 'needs-you'])
    expect(order(wt)).toEqual(['needs-you', 'running'])
  })

  it('in der Ansicht eines Worktrees steht „Neue Session“ hinter denen, die dich brauchen, im ganzen Raster vorn', () => {
    expect(rasterPlaces(tilesOf(sessions), false)[0]).toEqual({ key: 'new-session' })
    const places = rasterPlaces(tilesOf(sessions, { worktree: wt }), true)
    expect(places.map(({ tile }) => tile?.session.status ?? 'karte')).toEqual(['needs-you', 'karte', 'running'])
  })
})

describe('isTileHidden und shellsInView: nur unsichtbar, samt Terminal (infrastructure/24)', () => {
  const all = () => true

  it('der Statusfilter, die Identität und ein anderer Worktree verbergen eine Kachel', () => {
    const [running, waiting] = sessions as [Session, Session]
    expect(isTileHidden(running, { statusFilter: ['running'], worktree: undefined, accepts: all })).toBe(false)
    expect(isTileHidden(waiting, { statusFilter: ['running'], worktree: undefined, accepts: all })).toBe(true)
    expect(isTileHidden(running, { statusFilter: [], worktree: wt, accepts: all })).toBe(true)
    expect(isTileHidden(waiting, { statusFilter: [], worktree: wt, accepts: all })).toBe(false)
    expect(isTileHidden(running, { statusFilter: [], worktree: undefined, accepts: () => false })).toBe(true)
  })

  it('in der Ansicht eines Worktrees nur seine Terminals, und nur, was zum Filter passt', () => {
    const shells = [
      { id: 't1', folder: '/umgebung/wt' },
      { id: 't2', folder: '/umgebung' }
    ]
    const view = { roots: ['/umgebung/wt'], platform: 'posix' as const }
    expect(shellsInView(shells, { ...view, worktree: undefined, accepts: all }).map(({ id }) => id)).toEqual([
      't1',
      't2'
    ])
    expect(shellsInView(shells, { ...view, worktree: wt, accepts: all }).map(({ id }) => id)).toEqual(['t1'])
    expect(shellsInView(shells, { ...view, worktree: undefined, accepts: ({ id }) => id === 't2' })).toEqual([
      shells[1]
    ])
  })
})

describe('Hinweise über und im Raster (infrastructure/24)', () => {
  it('ein Filter ohne Treffer meldet sich, nur wenn er gesetzt ist und die Sessions zu lesen waren', () => {
    const none = { visibleTiles: 0, visibleShells: 0 }
    expect(isEmptyFilter(facts(none))).toBe(false)
    expect(isEmptyFilter(facts({ ...none, filtered: true }))).toBe(true)
    expect(isEmptyFilter(facts({ ...none, filtered: true, failed: true }))).toBe(false)
    expect(isEmptyFilter(facts({ filtered: true }))).toBe(false)
  })

  it('ohne Sessions steht ein Terminal im Raster; erst ohne beide nur die Karte, ohne Zeile der Filter', () => {
    const withShell = facts({ tiles: 0, visibleTiles: 0 })
    expect([isOnlyCard(withShell), showsFilterRow(withShell), isNoticeEmpty(withShell)]).toEqual([false, true, false])
    const empty = facts({ tiles: 0, shells: 0, visibleTiles: 0, visibleShells: 0 })
    expect([isOnlyCard(empty), showsFilterRow(empty), isNoticeEmpty(empty)]).toEqual([true, false, true])
  })

  it('die Zeile der Filter steht in der Ansicht eines Worktrees nur mit gesetztem Filter, dort kein leerer Hinweis', () => {
    expect(showsFilterRow(facts())).toBe(true)
    expect(showsFilterRow(facts({ worktree: wt }))).toBe(false)
    expect(showsFilterRow(facts({ worktree: wt, filtered: true }))).toBe(true)
    expect(isNoticeEmpty(facts({ worktree: wt, tiles: 0, shells: 0 }))).toBe(false)
  })

  it('nur die Karte steht da, wenn die Ansicht eines Worktrees nichts Sichtbares hat', () => {
    expect(isOnlyCard(facts({ worktree: wt }))).toBe(false)
    expect(isOnlyCard(facts({ worktree: wt, visibleTiles: 0, visibleShells: 0 }))).toBe(true)
    expect(isOnlyCard(facts({ worktree: wt, read: false, visibleTiles: 0, visibleShells: 0 }))).toBe(false)
  })

  it('die Hinweise auf Wartende fehlen in der Ansicht eines Worktrees und wenn der Statusfilter sie nicht meint', () => {
    expect(showsAttention(undefined, [])).toBe(true)
    expect(showsAttention(undefined, ['running', 'needs-you'])).toBe(true)
    expect(showsAttention(undefined, ['running'])).toBe(false)
    expect(showsAttention(wt, [])).toBe(false)
  })
})
