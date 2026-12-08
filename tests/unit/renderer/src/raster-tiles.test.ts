import { describe, expect, it } from 'vitest'
import type { Session } from '../../../../src/shared/session'
import { rasterTiles, tileAction } from '../../../../src/renderer/src/raster-tiles'
import { continueWith, finish, reach, startBuild } from '../../../../src/renderer/src/start-steps'

const session = (id: string, status?: Session['status']): Session =>
  ({ id, cwd: '/p', lastActivity: 0, archived: false, status, location: 'background' })

const keys = (tiles: ReturnType<typeof rasterTiles>): string[] => tiles.map(({ key }) => key)

describe('Kacheln im Raster', () => {
  const others = [session('a', 'needs-you'), session('b', 'free'), session('c', 'running')]

  it('ordnet nach Status, innerhalb eines Status nach Startzeit', () => {
    expect(keys(rasterTiles({ sessions: others, builds: new Map() }))).toEqual(['a', 'b', 'c'])
  })

  it('die neue Session steht ohne ID schon dort, wo sie nach dem Start steht', () => {
    const start = startBuild(100, { name: 'Entwurf', prompt: '' })
    const before = rasterTiles({ sessions: others, newSession: { build: start }, builds: new Map() })
    expect(keys(before)).toEqual(['a', 'b', 'start-100', 'c'])
    expect(before[2]).toMatchObject({ provisional: true, session: { title: 'Entwurf', status: 'free' } })

    // Die ID ist da, die Erkennung kennt sie noch nicht: dieselbe Kachel.
    const withId = new Map([['neu', continueWith(reach(start, 'found', 200), undefined, 300)]])
    expect(keys(rasterTiles({ sessions: others, builds: withId }))).toEqual(['a', 'b', 'start-100', 'c'])

    // Die Erkennung kennt sie, noch ohne Status: dieselbe Stelle, derselbe Schlüssel.
    const listed = [...others, session('neu')]
    const tiles = rasterTiles({ sessions: listed, builds: withId })
    expect(keys(tiles)).toEqual(['a', 'b', 'start-100', 'c'])
    expect(tiles[2]).toMatchObject({ provisional: false, session: { id: 'neu' } })

    // Mit Status, auch nach dem ersten Bild.
    const done = new Map([['neu', finish(withId.get('neu')!, 400)]])
    expect(keys(rasterTiles({ sessions: [...others, session('neu', 'free')], builds: done })))
      .toEqual(['a', 'b', 'start-100', 'c'])
  })

  it('mit erstem Auftrag erwartet sie „läuft“', () => {
    const start = startBuild(100, { name: '', prompt: 'mach was' })
    expect(keys(rasterTiles({ sessions: others, newSession: { build: start }, builds: new Map() })))
      .toEqual(['a', 'b', 'c', 'start-100'])
  })

  it('genau eine Kachel je Session, auch wenn Start und Erkennung sich überschneiden', () => {
    const start = startBuild(100)
    const withId = new Map([['neu', continueWith(start, undefined, 300)]])
    const tiles = rasterTiles({ sessions: [...others, session('neu')], newSession: undefined, builds: withId })
    expect(keys(tiles).filter((key) => key === 'start-100')).toHaveLength(1)
    expect(tiles).toHaveLength(4)
  })

  it('vorhandene Sessions behalten ihre ID als Schlüssel, auch mit Aufbau', () => {
    const builds = new Map([['b', { ...startBuild(5), fresh: false }]])
    expect(keys(rasterTiles({ sessions: others, builds }))).toEqual(['a', 'b', 'c'])
  })
})

describe('tileAction', () => {
  it('ohne ID der Start, aus dem Start nur das Terminal, sonst die Session', () => {
    expect(tileAction({ session: session(''), provisional: true })).toBe('starting')
    expect(tileAction({ session: session('a'), provisional: true })).toBe('show')
    expect(tileAction({ session: session('a'), provisional: false })).toBe('open')
  })
})
