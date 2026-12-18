import { describe, expect, it } from 'vitest'
import type { Session } from '@src/shared/session'
import { hasId, isSettled, rasterPlaces, rasterTiles, tileAction } from '@src/renderer/src/sessions/raster-tiles'
import { continueWith, finish, reach, startBuild } from '@src/renderer/src/sessions/start-steps'
import { session as buildSession } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'

const session = (id: string, status?: Session['status']): Session =>
  buildSession({ id, cwd: '/p', location: 'background', ...(status ? { status } : {}) })

const keys = (tiles: ReturnType<typeof rasterTiles>): string[] => tiles.map(({ key }) => key)

describe('Plätze im Raster', () => {
  const list = [session('a', 'needs-you'), session('b', 'needs-you'), session('c', 'running')]
  const places = (sessions: Session[], needsYouFirst: boolean) =>
    rasterPlaces(rasterTiles({ sessions, all: sessions, builds: new Map() }), needsYouFirst).map(({ key }) => key)

  it('„Neue Session“ steht vorn', () => {
    expect(places(list, false)).toEqual(['new-session', 'a', 'b', 'c'])
    expect(places([], false)).toEqual(['new-session'])
  })

  it('in der Ansicht eines Worktrees hinter denen, die dich brauchen (worktree-management/29)', () => {
    expect(places(list, true)).toEqual(['a', 'b', 'new-session', 'c'])
    expect(places(list.slice(0, 2), true)).toEqual(['a', 'b', 'new-session'])
    expect(places(list.slice(2), true)).toEqual(['new-session', 'c'])
    expect(places([], true)).toEqual(['new-session'])
  })
})

describe('Kacheln im Raster', () => {
  const others = [session('a', 'needs-you'), session('b', 'free'), session('c', 'running')]

  it('ordnet nach Status, innerhalb eines Status nach Startzeit', () => {
    expect(keys(rasterTiles({ sessions: others, all: others, builds: new Map() }))).toEqual(['a', 'b', 'c'])
  })

  it('eine Session ohne Status steht vor einer beendeten und hinter einer laufenden', () => {
    const list = [session('e', 'ended'), session('u'), session('c', 'running')]
    expect(keys(rasterTiles({ sessions: list, all: list, builds: new Map() }))).toEqual(['c', 'u', 'e'])
  })

  it('die neue Session steht ohne ID schon dort, wo sie nach dem Start steht', () => {
    const start = startBuild(100, { name: 'Entwurf', prompt: '' })
    const before = rasterTiles({ sessions: others, all: others, newSession: { build: start }, builds: new Map() })
    expect(keys(before)).toEqual(['a', 'b', 'start-100', 'c'])
    expect(before[2]).toMatchObject({ provisional: true, session: { title: 'Entwurf', status: 'free' } })

    // Die ID ist da, die Erkennung kennt sie noch nicht: dieselbe Kachel.
    const withId = new Map([[sid('neu'), continueWith(reach(start, 'found', 200), undefined, 300)]])
    expect(keys(rasterTiles({ sessions: others, all: others, builds: withId }))).toEqual(['a', 'b', 'start-100', 'c'])

    // Die Erkennung kennt sie, noch ohne Status: dieselbe Stelle, derselbe Schlüssel.
    const listed = [...others, session('neu')]
    const tiles = rasterTiles({ sessions: listed, all: listed, builds: withId })
    expect(keys(tiles)).toEqual(['a', 'b', 'start-100', 'c'])
    expect(tiles[2]).toMatchObject({ provisional: false, session: { id: 'neu' } })

    // Mit Status, auch nach dem ersten Bild.
    const done = new Map([[sid('neu'), finish(withId.get(sid('neu'))!, 400)]])
    const ready = [...others, session('neu', 'free')]
    expect(keys(rasterTiles({ sessions: ready, all: ready, builds: done }))).toEqual(['a', 'b', 'start-100', 'c'])
  })

  it('mit erstem Auftrag erwartet sie „läuft“', () => {
    const start = startBuild(100, { name: '', prompt: 'mach was' })
    expect(
      keys(rasterTiles({ sessions: others, all: others, newSession: { build: start }, builds: new Map() }))
    ).toEqual(['a', 'b', 'c', 'start-100'])
  })

  it('genau eine Kachel je Session, auch wenn Start und Erkennung sich überschneiden', () => {
    const start = startBuild(100)
    const withId = new Map([[sid('neu'), continueWith(start, undefined, 300)]])
    const listed = [...others, session('neu')]
    const tiles = rasterTiles({ sessions: listed, all: listed, newSession: undefined, builds: withId })
    expect(keys(tiles).filter((key) => key === 'start-100')).toHaveLength(1)
    expect(tiles).toHaveLength(4)
  })

  it('eine archivierte oder beendete Session aus dem Start kommt nicht als Kachel ohne Titel zurück', () => {
    const builds = new Map([[sid('neu'), finish(continueWith(startBuild(100), undefined, 300), 400)]])
    const archived = { ...session('neu', 'free'), archived: true, title: 'Entwurf' }
    const tiles = rasterTiles({ sessions: others, all: [...others, archived], builds })
    expect(keys(tiles)).toEqual(['a', 'b', 'c'])
  })

  it('vorhandene Sessions behalten ihre ID als Schlüssel, auch mit Aufbau', () => {
    const builds = new Map([[sid('b'), { ...startBuild(5), fresh: false }]])
    expect(keys(rasterTiles({ sessions: others, all: others, builds }))).toEqual(['a', 'b', 'c'])
  })
})

describe('tileAction', () => {
  it('ohne ID der Start, aus dem Start nur das Terminal, sonst die Session', () => {
    expect(tileAction({ session: { ...session('a'), id: '' }, provisional: true })).toBe('starting')
    expect(tileAction({ session: session('a'), provisional: true })).toBe('show')
    expect(tileAction({ session: session('a'), provisional: false })).toBe('open')
  })
})

describe('isSettled', () => {
  it('nur eine fertige Kachel mit ID ist eine Session mit Menü (architecture/102)', () => {
    const named = session('a')
    const starting = { ...session('a'), id: '' as const }
    expect([hasId(named), hasId(starting)]).toEqual([true, false])
    expect(isSettled(named, false)).toBe(true)
    expect(isSettled(named, undefined)).toBe(true)
    expect(isSettled(named, true)).toBe(false)
    expect(isSettled(starting, false)).toBe(false)
  })
})
